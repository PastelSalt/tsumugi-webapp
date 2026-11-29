import fs from 'node:fs'
import mongoose from 'mongoose'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
// helpers.js first: it points the backup folder at a temporary one before the server code reads it.
import { clearDb, makeProject, signUp, startDb, stopDb } from './helpers.js'
import { migrateNotes, splitBody } from '../src/services/migrate-notes.js'

beforeAll(startDb, 180_000)
afterAll(stopDb)
beforeEach(clearDb)

const api = '/api/v1'
const db = (name) => mongoose.connection.collection(name)
const oid = () => new mongoose.Types.ObjectId()

/** What an earlier version would have stored for one project. */
async function seedLibrary() {
  const a = await signUp()
  const p = await makeProject(a)
  const me = (await a.get(`${api}/me`)).body.data
  const base = { workspaceId: new mongoose.Types.ObjectId(me.workspaceId), projectId: new mongoose.Types.ObjectId(p.id), deletedAt: null, createdAt: new Date('2026-01-01'), updatedAt: new Date('2026-02-01') }
  const docId = oid()
  await db('docs').insertMany([
    { ...base, _id: docId, title: 'Brief', body: '# Brief', description: 'About it', tags: ['spec'], status: 'Final' },
    { ...base, _id: oid(), title: 'Binned', body: 'old', tags: [], status: 'Draft', deletedAt: new Date() },
  ])
  await db('docversions').insertOne({ workspaceId: base.workspaceId, documentId: docId, version: 1, body: '# Brief' })
  await db('files').insertMany([
    { ...base, _id: oid(), name: 'Repo', url: 'https://github.com/x/y', kind: 'link' },
    { ...base, _id: oid(), name: 'cover.png', storageKey: 'abc.png', kind: 'image' },
  ])
  const changeId = oid()
  await db('changes').insertOne({ ...base, _id: changeId, recordType: 'File', recordId: docId, summary: 'Created the document', at: new Date() })
  await db('links').insertOne({ ...base, relation: 'satisfies', a: { type: 'File', id: docId }, b: { type: 'Requirement', id: oid() } })
  return { a, p, docId }
}

describe('moving the old library into notes', () => {
  it('only reports until asked to apply', async () => {
    const { a } = await seedLibrary()
    expect(await migrateNotes()).toMatchObject({ documents: 2, files: 2, uploads: 1, notesToCreate: 3, created: 0, removed: false, backups: [] })
    expect((await a.get(`${api}/notes`)).body.data).toEqual([])
    await expect(migrateNotes({ dropOld: true })).rejects.toThrow(/--apply/)
    expect(await db('docs').countDocuments()).toBe(2)
  })

  it('creates the notes once, keeps old data until told to remove it, and backs it up', async () => {
    const { a, p, docId } = await seedLibrary()
    // Old history is hidden even before it is removed.
    expect((await a.get(`${api}/changes`)).body.data.every((c) => c.recordType !== 'File')).toBe(true)
    const applied = await migrateNotes({ apply: true })
    expect(applied.created).toBe(3)
    expect(JSON.parse(fs.readFileSync(applied.backups[0], 'utf8')).docs).toHaveLength(2)
    const notes = (await a.get(`${api}/notes?projectId=${p.id}`)).body.data
    expect(notes.map((n) => n.title).sort()).toEqual(['Brief', 'Saved links'])
    const brief = (await a.get(`${api}/notes/${docId}`)).body.data
    expect(brief).toMatchObject({ body: '> About it\n\n# Brief', tags: ['spec', 'final'], updatedAt: '2026-02-01' })
    const links = (await a.get(`${api}/notes/${notes.find((n) => n.title === 'Saved links').id}`)).body.data.body
    expect(links).toContain('- [Repo](https://github.com/x/y)')
    expect(links).toContain('cover.png (stored on the server as uploads/')
    expect((await a.get(`${api}/trash`)).body.data.map((t) => t.title)).toContain('Binned') // deleted documents stay deleted
    expect((await migrateNotes({ apply: true })).created).toBe(0) // safe to repeat
    expect(await db('docs').countDocuments()).toBe(2)

    expect((await migrateNotes({ dropOld: true })).removed).toBe(true)
    for (const name of ['docs', 'docversions', 'files']) expect(await db(name).countDocuments(), name).toBe(0)
    expect(await db('changes').countDocuments({ recordType: 'File' })).toBe(0)
    expect(await db('links').countDocuments({ relation: 'satisfies' })).toBe(0)
    expect((await a.get(`${api}/notes`)).body.data).toHaveLength(2)
    expect((await migrateNotes()).nothing).toBe(true)
  })

  it('splits text that is too long for one note without losing any', () => {
    const text = Array.from({ length: 50 }, (_, i) => `line ${i}`).join('\n')
    const parts = splitBody(text, 60)
    expect(parts.length).toBeGreaterThan(1)
    expect(parts.every((p) => p.length <= 60)).toBe(true)
    expect(parts.join('\n')).toBe(text)
  })
})
