// Moves what earlier versions stored in the library into notes (PLAN-E-01 section 8).
// Documents become notes; saved links and the names of uploaded files become one note per project.
import fs from 'node:fs'
import path from 'node:path'
import mongoose from 'mongoose'
import { config, LIMITS } from '../config.js'
import { NoteModel } from '../models.js'
import { LEGACY_COLLECTIONS } from './account.js'

const LINKS_TAG = 'from-library'
const collection = (name) => mongoose.connection.collection(name)
const all = (name, filter = {}) => collection(name).find(filter).toArray()

/** Splits text into pieces a note can hold, at line breaks where possible, so nothing is cut off. */
export function splitBody(text, size = LIMITS.noteBody) {
  const parts = []
  let rest = text
  while (rest.length > size) {
    const cut = rest.lastIndexOf('\n', size)
    const at = cut > size / 2 ? cut : size
    parts.push(rest.slice(0, at))
    rest = rest.slice(at).replace(/^\n/, '')
  }
  parts.push(rest)
  return parts
}

const note = ({ _id = new mongoose.Types.ObjectId(), from, title, body, tags = [] }) => ({
  _id,
  workspaceId: from.workspaceId,
  projectId: from.projectId ?? null,
  title: title.slice(0, 200) || 'Untitled note',
  body,
  bytes: Buffer.byteLength(title.slice(0, 200)) + Buffer.byteLength(body),
  tags: tags.slice(0, 20),
  pinned: false,
  revision: 1,
  deletedAt: from.deletedAt ?? null,
  deletedBatchId: from.deletedBatchId ?? null,
  createdAt: from.createdAt ?? new Date(),
  updatedAt: from.updatedAt ?? new Date(),
})

/** Works out the notes that should exist, without writing anything. Safe to repeat: made notes are skipped. */
export async function planNotes() {
  const [docs, files] = await Promise.all([all('docs'), all('files')])
  const existing = await all('notes')
  const have = new Set(existing.map((n) => String(n._id)))
  const linkNotes = new Set(existing.filter((n) => n.tags?.includes(LINKS_TAG)).map((n) => `${n.workspaceId}:${n.projectId}`))
  const notes = []
  for (const d of docs) {
    if (have.has(String(d._id))) continue // the note keeps the document's id
    const intro = d.description ? `> ${d.description.replace(/\n/g, '\n> ')}\n\n` : ''
    const parts = splitBody(`${intro}${d.body ?? ''}`)
    parts.forEach((body, i) => notes.push(note({
      ...(i === 0 ? { _id: d._id } : {}), from: d, body,
      title: i === 0 ? d.title : `${d.title} (part ${i + 1})`,
      tags: [...(d.tags ?? []), ...(d.status === 'Final' ? ['final'] : [])],
    })))
  }
  const groups = new Map()
  for (const f of files.filter((x) => !x.deletedAt)) {
    const key = `${f.workspaceId}:${f.projectId}`
    if (linkNotes.has(key)) continue
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(f)
  }
  for (const list of groups.values()) {
    const line = (f) => {
      const about = f.description ? ` — ${f.description.replace(/\s+/g, ' ')}` : ''
      if (f.url) return `- [${f.name.replace(/[[\]]/g, '')}](${f.url})${about}`
      return `- ${f.name}${f.storageKey ? ` (stored on the server as uploads/${f.workspaceId}/${f.storageKey})` : ''}${about}`
    }
    const links = list.filter((f) => f.url)
    const uploads = list.filter((f) => !f.url)
    const body = [
      links.length ? `## Saved links\n${links.map(line).join('\n')}` : '',
      uploads.length ? `## Files that were in the library\n${uploads.map(line).join('\n')}` : '',
    ].filter(Boolean).join('\n\n')
    splitBody(body).forEach((part, i) => notes.push(note({ from: { ...list[0], createdAt: undefined, updatedAt: undefined }, body: part, title: i ? `Saved links (part ${i + 1})` : 'Saved links', tags: [LINKS_TAG] })))
  }
  return { notes, documents: docs.length, files: files.length, uploads: files.filter((f) => f.storageKey).length }
}

async function legacyData() {
  const data = {}
  for (const name of LEGACY_COLLECTIONS) data[name] = await all(name)
  data.links = await all('links', { relation: { $in: ['satisfies', 'attached'] } })
  data.changes = await all('changes', { recordType: 'File' })
  return data
}

const empty = (data) => Object.values(data).every((rows) => rows.length === 0)

/** Writes everything that is about to change to a JSON file and returns its path. */
async function backup(data, label) {
  fs.mkdirSync(config.backupDir, { recursive: true })
  const file = path.join(config.backupDir, `library-${label}-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
  fs.writeFileSync(file, JSON.stringify(data, null, 2))
  return file
}

/**
 * Reports by default. `apply` creates the notes and changes nothing else. `dropOld` then removes the old library
 * collections, their links, and their history entries. Each writing step saves a backup first. Stored upload files
 * are never touched.
 */
export async function migrateNotes({ apply = false, dropOld = false } = {}) {
  const data = await legacyData()
  const plan = await planNotes()
  const report = {
    documents: plan.documents, files: plan.files, uploads: plan.uploads,
    notesToCreate: plan.notes.length, oldLinks: data.links.length, oldHistory: data.changes.length,
    nothing: empty(data), created: 0, removed: false, backups: [],
  }
  if (report.nothing) return report
  if (apply && plan.notes.length) {
    report.backups.push(await backup(data, 'before-notes'))
    await NoteModel.init()
    await collection('notes').insertMany(plan.notes)
    report.created = plan.notes.length
  }
  if (dropOld) {
    const left = (await planNotes()).notes.length
    if (left) throw new Error(`${left} notes have not been created yet. Run with --apply first.`)
    report.backups.push(await backup(data, 'before-removal'))
    const changeIds = data.changes.map((c) => c._id)
    await collection('links').deleteMany({ $or: [{ relation: { $in: ['satisfies', 'attached'] } }, { 'a.id': { $in: changeIds } }] })
    await collection('changes').deleteMany({ recordType: 'File' })
    for (const name of LEGACY_COLLECTIONS) await collection(name).deleteMany({})
    report.removed = true
  }
  return report
}
