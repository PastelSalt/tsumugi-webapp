// Notes: a personal notepad. A note may belong to a project or stand alone (PLAN-E-01 Part A). Text only.
import { LIMITS } from '../config.js'
import { AppError, unprocessable } from '../errors.js'
import { localDate, localIso } from '../lib/dates.js'
import { NoteModel } from '../models.js'
import { loadOne, loadProject, newId, scope } from './common.js'
import { checkStorage, storedBytes } from './limits.js'

const bytesOf = (title, body) => Buffer.byteLength(title) + Buffer.byteLength(body)
const normalize = (text) => text.replace(/\r\n?/g, '\n')
const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** The first words of a note without Markdown marks, for lists. */
export const excerptOf = (body, length = 160) => {
  const plain = body.slice(0, 600).replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim()
  return plain.length > length ? `${plain.slice(0, length - 1)}…` : plain
}

export const shapeNote = (ctx, n, { withBody = false } = {}) => ({
  id: String(n._id),
  projectId: n.projectId ? String(n.projectId) : null,
  title: n.title,
  excerpt: excerptOf(n.body ?? ''),
  tags: n.tags ?? [],
  pinned: Boolean(n.pinned),
  revision: n.revision,
  bytes: n.bytes ?? 0,
  createdAt: localDate(n.createdAt, ctx.timeZone),
  updatedAt: localDate(n.updatedAt, ctx.timeZone),
  editedAt: localIso(n.updatedAt, ctx.timeZone),
  ...(withBody ? { body: n.body ?? '' } : {}),
})

/** Notes of the workspace, pinned first, then newest. `projectId: 'none'` means notes outside any project. */
export function listNotes(ctx, { projectId, q } = {}) {
  const filter = scope(ctx)
  if (projectId === 'none') filter.projectId = null
  else if (projectId) filter.projectId = projectId
  if (q) {
    const pattern = { $regex: escapeRegex(q.trim()), $options: 'i' }
    filter.$or = [{ title: pattern }, { body: pattern }, { tags: pattern }]
  }
  return NoteModel.find(filter).sort({ pinned: -1, updatedAt: -1, _id: -1 }).lean()
}

export const getNote = (ctx, id) => loadOne(ctx, NoteModel, id, 'That note')

export async function usage(ctx) {
  const [row] = await NoteModel.aggregate([{ $match: { workspaceId: ctx.workspaceId, deletedAt: null } }, { $group: { _id: null, bytes: { $sum: '$bytes' }, count: { $sum: 1 } } }])
  const account = await storedBytes(ctx)
  return { count: row?.count ?? 0, countLimit: LIMITS.noteCount, usedBytes: row?.bytes ?? 0, limitBytes: LIMITS.noteBytes, accountBytes: account.live, accountLimitBytes: LIMITS.accountBytes }
}

function checkBody(body) {
  if (body.includes('\u0000')) throw unprocessable('note.bad_body', 'Notes cannot contain null characters.')
  if (body.length > LIMITS.noteBody) throw unprocessable('note.too_long', `A note can hold up to ${LIMITS.noteBody.toLocaleString('en-US')} characters.`)
}

/** Refuses growth past the account's note storage. Deleted notes get an equal allowance on top. */
async function checkRoom(ctx, { addedNotes = 0, addedBytes = 0 }) {
  if (addedNotes <= 0 && addedBytes <= 0) return
  const full = new AppError(422, 'limit.notes', `Your notes are full: up to ${LIMITS.noteCount} notes and ${Math.round(LIMITS.noteBytes / (1024 * 1024))} MB of text. Delete some you no longer need.`)
  const now = await usage(ctx)
  if (now.count + addedNotes > LIMITS.noteCount || now.usedBytes + addedBytes > LIMITS.noteBytes) throw full
  const [all] = await NoteModel.aggregate([{ $match: { workspaceId: ctx.workspaceId } }, { $group: { _id: null, bytes: { $sum: '$bytes' }, count: { $sum: 1 } } }])
  if ((all?.count ?? 0) + addedNotes > LIMITS.noteCount * 2 || (all?.bytes ?? 0) + addedBytes > LIMITS.noteBytes * 2) throw full
}

export async function createNote(ctx, { projectId = null, title, body = '', tags, pinned }) {
  if (projectId) await loadProject(ctx, projectId, { write: true })
  const text = normalize(body)
  checkBody(text)
  const name = title?.trim() || 'Untitled note'
  const bytes = bytesOf(name, text)
  await checkRoom(ctx, { addedNotes: 1, addedBytes: bytes })
  await checkStorage(ctx, { title: name, body: text })
  const note = await NoteModel.create({ workspaceId: ctx.workspaceId, projectId, title: name, body: text, bytes, tags: tags ?? [], pinned: pinned ?? false })
  return note.toObject()
}

/**
 * Changes a note. A change of title or text needs `baseRevision`, so that saving from old text is refused (412) and
 * returns the current text instead of overwriting it.
 */
export async function updateNote(ctx, id, { title, body, baseRevision, projectId, tags, pinned }) {
  const note = await getNote(ctx, id)
  if (note.projectId) await loadProject(ctx, note.projectId, { write: true })
  const set = {}
  if (tags !== undefined) set.tags = tags
  if (pinned !== undefined) set.pinned = pinned
  if (projectId !== undefined) {
    if (projectId) await loadProject(ctx, projectId, { write: true })
    set.projectId = projectId
  }
  const stale = (current) => new AppError(412, 'version_mismatch', 'This note changed somewhere else.', { current: { revision: current.revision, title: current.title, body: current.body } })
  let textChanged = false
  if (title !== undefined || body !== undefined) {
    const nextTitle = title === undefined ? note.title : title.trim() || 'Untitled note'
    const nextBody = body === undefined ? note.body : normalize(body)
    checkBody(nextBody)
    textChanged = nextTitle !== note.title || nextBody !== note.body
    if (textChanged) {
      if (baseRevision !== note.revision) throw stale(note)
      const bytes = bytesOf(nextTitle, nextBody)
      await checkRoom(ctx, { addedBytes: bytes - (note.bytes ?? 0) })
      await checkStorage(ctx, { title: nextTitle, body: nextBody }, note)
      Object.assign(set, { title: nextTitle, body: nextBody, bytes, revision: note.revision + 1 })
    }
  }
  if (!Object.keys(set).length) return note
  // Matching the revision in the query closes the gap between reading and writing.
  const filter = scope(ctx, { _id: id, ...(textChanged ? { revision: note.revision } : {}) })
  const updated = await NoteModel.findOneAndUpdate(filter, { $set: set }, { returnDocument: 'after' }).lean()
  if (!updated) throw stale(await getNote(ctx, id))
  return updated
}

export async function deleteNote(ctx, id) {
  const note = await getNote(ctx, id)
  if (note.projectId) await loadProject(ctx, note.projectId, { write: true })
  await NoteModel.updateOne(scope(ctx, { _id: id }), { deletedAt: new Date(), deletedBatchId: newId() })
}
