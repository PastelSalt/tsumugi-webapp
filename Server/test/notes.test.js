import request from 'supertest'
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { config, LIMITS } from '../src/config.js'
import { AuditModel, ChangeModel, LinkModel } from '../src/models.js'
import { purgeOld } from '../src/services/trash.js'
import { app, clearDb, makeProject, signUp, startDb, stopDb } from './helpers.js'

beforeAll(startDb, 180_000)
afterAll(stopDb)
const original = { ...LIMITS }
beforeEach(async () => { Object.assign(LIMITS, original); config.signupsOpen = true; await clearDb() })

const api = '/api/v1'

describe('notes', () => {
  it('writes independent and project notes, lists them without bodies, and moves them in and out', async () => {
    const a = await signUp()
    const p = await makeProject(a)
    const loose = (await a.post(`${api}/notes`).send({ title: 'Groceries', body: '## List\n- **rice**\n- [shop](https://example.com)', tags: ['Home'] })).body.data
    expect(loose).toMatchObject({ projectId: null, revision: 1, tags: ['home'], pinned: false, excerpt: 'List rice shop' })
    const tied = (await a.post(`${api}/notes`).send({ projectId: p.id, body: 'line\r\nnext' })).body.data
    expect(tied).toMatchObject({ projectId: p.id, title: 'Untitled note', body: 'line\nnext' })

    const all = (await a.get(`${api}/notes`)).body.data
    expect(all).toHaveLength(2)
    expect(all.every((n) => n.body === undefined)).toBe(true)
    expect((await a.get(`${api}/notes?projectId=none`)).body.data.map((n) => n.id)).toEqual([loose.id])
    expect((await a.get(`${api}/notes?projectId=${p.id}`)).body.data.map((n) => n.id)).toEqual([tied.id])
    expect((await a.get(`${api}/notes?q=rice`)).body.data.map((n) => n.id)).toEqual([loose.id])
    expect((await a.get(`${api}/notes?q=.*`)).body.data).toEqual([]) // literal text, never a pattern

    const moved = (await a.patch(`${api}/notes/${loose.id}`).send({ projectId: p.id, pinned: true })).body.data
    expect(moved).toMatchObject({ projectId: p.id, pinned: true, revision: 1 }) // moving is not a text change
    expect((await a.get(`${api}/notes`)).body.data[0].id).toBe(loose.id) // pinned first
    expect((await a.patch(`${api}/notes/${loose.id}`).send({ projectId: null })).body.data.projectId).toBeNull()
  })

  it('refuses a save made from old text and returns the current text', async () => {
    const a = await signUp()
    const n = (await a.post(`${api}/notes`).send({ title: 'Plan', body: 'one' })).body.data
    const second = (await a.patch(`${api}/notes/${n.id}`).send({ body: 'two', baseRevision: 1 })).body.data
    expect(second.revision).toBe(2)
    const stale = await a.patch(`${api}/notes/${n.id}`).send({ body: 'overwrite', baseRevision: 1 })
    expect(stale.status).toBe(412)
    expect(stale.body.error.details.current).toEqual({ revision: 2, title: 'Plan', body: 'two' })
    expect((await a.patch(`${api}/notes/${n.id}`).send({ body: 'no base' })).status).toBe(400)
    // Saving the same text again is not a conflict and does not count as a new revision.
    expect((await a.patch(`${api}/notes/${n.id}`).send({ body: 'two', baseRevision: 1 })).body.data.revision).toBe(2)
    const results = await Promise.all(['x', 'y'].map((body) => a.patch(`${api}/notes/${n.id}`).send({ body, baseRevision: 2 })))
    expect(results.map((r) => r.status).sort()).toEqual([200, 412]) // two saves at once: one wins
  })

  it('exports one note as Markdown and includes all notes in the account export', async () => {
    const a = await signUp()
    const n = (await a.post(`${api}/notes`).send({ title: 'Idea', body: 'Something good' })).body.data
    const md = await a.get(`${api}/notes/${n.id}/export`)
    expect(md.headers['content-type']).toMatch(/text\/markdown/)
    expect(md.text).toBe('# Idea\n\nSomething good')
    const data = JSON.parse((await a.get(`${api}/me/export`)).text)
    expect(data.notes[0]).toMatchObject({ title: 'Idea', body: 'Something good' })
    const snap = (await a.get(`${api}/workspace/snapshot`)).body.data
    expect(snap.notes[0].body).toBeUndefined()
    expect(snap.files).toBeUndefined()
    const hits = (await a.get(`${api}/search?q=something`)).body.data
    expect(hits).toEqual([expect.objectContaining({ type: 'Note', title: 'Idea', subtitle: 'No project', href: `/notes?note=${n.id}` })])
  })

  it('follows its project into Recently deleted and back, and is read-only while archived', async () => {
    const a = await signUp()
    const p = await makeProject(a)
    const n = (await a.post(`${api}/notes`).send({ projectId: p.id, title: 'N' })).body.data
    await a.patch(`${api}/projects/${p.id}`).send({ archived: true })
    expect((await a.patch(`${api}/notes/${n.id}`).send({ title: 'changed', baseRevision: 1 })).status).toBe(409)
    expect((await a.delete(`${api}/notes/${n.id}`)).status).toBe(409)
    expect((await a.post(`${api}/notes`).send({ projectId: p.id })).status).toBe(409)
    await a.patch(`${api}/projects/${p.id}`).send({ archived: false })
    await a.delete(`${api}/projects/${p.id}`)
    expect((await a.get(`${api}/notes`)).body.data).toEqual([])
    await a.post(`${api}/projects/${p.id}/restore`)
    expect((await a.get(`${api}/notes`)).body.data.map((x) => x.id)).toEqual([n.id])
  })

  it('keeps notes private to their owner, including links into another account’s project', async () => {
    const a = await signUp('a@example.com'); const b = await signUp('b@example.com')
    const p = await makeProject(a)
    const n = (await a.post(`${api}/notes`).send({ title: 'private', body: 'private' })).body.data
    expect((await b.get(`${api}/notes/${n.id}`)).status).toBe(404)
    expect((await b.patch(`${api}/notes/${n.id}`).send({ pinned: true })).status).toBe(404)
    expect((await b.get(`${api}/notes`)).body.data).toEqual([])
    expect((await b.post(`${api}/notes`).send({ projectId: p.id })).status).toBe(404)
    const mine = (await b.post(`${api}/notes`).send({})).body.data
    expect((await b.patch(`${api}/notes/${mine.id}`).send({ projectId: p.id })).status).toBe(404)
  })
})

describe('account limits', () => {
  it('limits note length, note count, and total text, without losing what is stored', async () => {
    const a = await signUp()
    const long = await a.post(`${api}/notes`).send({ body: 'x'.repeat(LIMITS.noteBody + 1) })
    expect(long.status).toBe(422)
    expect(long.body.error.code).toBe('note.too_long')
    LIMITS.noteCount = 2
    LIMITS.noteBytes = 100
    const one = (await a.post(`${api}/notes`).send({ title: 'a', body: 'x'.repeat(40) })).body.data
    const grow = await a.patch(`${api}/notes/${one.id}`).send({ body: 'x'.repeat(200), baseRevision: 1 })
    expect(grow.body.error.code).toBe('limit.notes')
    expect((await a.get(`${api}/notes/${one.id}`)).body.data.body).toHaveLength(40)
    expect((await a.post(`${api}/notes`).send({ title: 'b' })).status).toBe(201)
    expect((await a.post(`${api}/notes`).send({ title: 'c' })).body.error.code).toBe('limit.notes')
    expect((await a.get(`${api}/notes/usage`)).body.data).toMatchObject({ count: 2, countLimit: 2, usedBytes: 42, limitBytes: 100 })
  })

  it('limits requirement-to-task links, changing nothing when one is refused', async () => {
    const a = await signUp()
    const p = await makeProject(a)
    const requirement = async (title) => (await a.post(`${api}/requirements`).send({ projectId: p.id, title })).body.data
    const [r1, r2] = [await requirement('R1'), await requirement('R2')]
    LIMITS.links = 1
    const t = (await a.post(`${api}/tasks`).send({ projectId: p.id, title: 'T', requirementIds: [r1.id] })).body.data
    const refused = await a.post(`${api}/tasks`).send({ projectId: p.id, title: 'T2', requirementIds: [r2.id] })
    expect(refused.body.error.code).toBe('limit.links')
    const patched = await a.patch(`${api}/tasks/${t.id}`).send({ title: 'Renamed', requirementIds: [r1.id, r2.id] })
    expect(patched.body.error.code).toBe('limit.links')
    const after = (await a.get(`${api}/workspace/snapshot`)).body.data.tasks
    expect(after.map((x) => [x.title, x.requirementIds])).toEqual([['T', [r1.id]]])
    // Swapping one link for another stays inside the limit.
    expect((await a.patch(`${api}/tasks/${t.id}`).send({ requirementIds: [r2.id] })).status).toBe(200)
  })

  it('holds one account to its storage limit across every kind of record, and always lets it make room', async () => {
    const a = await signUp()
    const p = await makeProject(a)
    const t = (await a.post(`${api}/tasks`).send({ projectId: p.id, title: 'T', notes: 'x'.repeat(2000) })).body.data
    const used = (await a.get(`${api}/notes/usage`)).body.data.accountBytes
    expect(used).toBeGreaterThan(2000)
    LIMITS.accountBytes = used + 500
    const big = 'y'.repeat(2000)
    for (const [method, url, body] of [
      ['post', '/tasks', { projectId: p.id, title: 'T2', notes: big }],
      ['patch', `/tasks/${t.id}`, { notes: big + big }],
      ['post', `/tasks/${t.id}/updates`, { body: 'z'.repeat(900) }],
      ['post', '/requirements', { projectId: p.id, title: 'R', description: big }],
      ['post', '/milestones', { projectId: p.id, title: 'M', start: '2026-01-01', due: '2026-02-01', description: big }],
      ['patch', `/projects/${p.id}`, { description: big }],
      ['post', '/notes', { title: 'N', body: big }],
    ]) {
      const res = await a[method](`${api}${url}`).send(body)
      expect(res.body.error?.code, `${method} ${url}`).toBe('limit.storage')
    }
    LIMITS.accountBytes = 100 // already over: finishing, shortening, and deleting still work
    expect((await a.patch(`${api}/tasks/${t.id}`).send({ status: 'Done' })).status).toBe(200)
    expect((await a.patch(`${api}/tasks/${t.id}`).send({ notes: 'short' })).status).toBe(200)
    expect((await a.delete(`${api}/tasks/${t.id}`)).status).toBe(204)
  })

  it('limits tasks and projects, counting deleted ones against a second allowance', async () => {
    const a = await signUp()
    LIMITS.projects = 1
    const p = await makeProject(a)
    expect((await a.post(`${api}/projects`).send({ name: 'Two' })).body.error.code).toBe('limit.projects')
    LIMITS.tasks = 2
    const add = () => a.post(`${api}/tasks`).send({ projectId: p.id, title: 'T' })
    for (let i = 0; i < 2; i += 1) {
      const t = (await add()).body.data
      await a.delete(`${api}/tasks/${t.id}`)
    }
    for (let i = 0; i < 2; i += 1) expect((await add()).status).toBe(201)
    expect((await add()).body.error.code).toBe('limit.tasks')
  })

  it('keeps only the newest history entries and removes old activity records', async () => {
    const a = await signUp()
    LIMITS.changes = 3
    const p = await makeProject(a)
    for (let i = 0; i < 5; i += 1) await a.post(`${api}/tasks`).send({ projectId: p.id, title: `T${i}` })
    const history = (await a.get(`${api}/changes`)).body.data
    expect(history).toHaveLength(3)
    expect(history[0].summary).toContain('T4')
    expect(await ChangeModel.countDocuments()).toBe(3)
    expect(await LinkModel.countDocuments({ relation: 'affects' })).toBe(3) // links of removed entries go with them
    await AuditModel.collection.updateMany({}, { $set: { at: new Date(Date.now() - 100 * 86_400_000) } })
    expect((await purgeOld()).activity).toBeGreaterThan(0)
    expect(await AuditModel.countDocuments()).toBe(0)
  })

  it('refuses new accounts when sign-up is closed, while existing ones keep working', async () => {
    const a = await signUp('a@example.com')
    config.signupsOpen = false
    const res = await request(app).post(`${api}/auth/register`).send({ email: 'new@example.com', password: 'correct horse battery', displayName: 'New', acceptTerms: true })
    expect(res.status).toBe(403)
    expect(res.body.error.code).toBe('auth.signups_closed')
    expect((await a.get(`${api}/me`)).status).toBe(200)
    expect((await request(app).post(`${api}/auth/login`).send({ email: 'a@example.com', password: 'correct horse battery' })).status).toBe(200)
  })
})
