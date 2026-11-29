import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { LIMITS } from '../src/config.js'
import { dependsOn, pickPrerequisites } from '../src/lib/prerequisites.js'
import { TaskModel } from '../src/models.js'
import { checkIntegrity } from '../src/services/integrity.js'
import { purgeOld } from '../src/services/trash.js'
import { clearDb, makeProject, signUp, startDb, stopDb } from './helpers.js'

beforeAll(startDb, 180_000)
afterAll(stopDb)
beforeEach(clearDb)

const api = '/api/v1'
const setup = async () => {
  const a = await signUp()
  const p = await makeProject(a)
  const add = async (title, extra = {}) => (await a.post(`${api}/tasks`).send({ projectId: p.id, title, ...extra })).body.data
  const patch = (id, body) => a.patch(`${api}/tasks/${id}`).send(body)
  const get = async (id) => (await a.get(`${api}/tasks/${id}`)).body.data
  return { a, p, add, patch, get }
}

describe('prerequisite rules', () => {
  const t = (id, needs = [], deleted = false) => ({ id, title: id.toUpperCase(), needs, deleted })

  it('follows chains and refuses loops, itself, strangers, and deleted tasks', () => {
    const tasks = [t('a', ['b']), t('b', ['c']), t('c'), t('d', [], true)]
    expect(dependsOn(tasks, 'a', 'c')).toBe(true)
    expect(dependsOn(tasks, 'c', 'a')).toBe(false)
    expect(pickPrerequisites(tasks, 'c', ['a']).error).toMatch(/loop/)
    expect(pickPrerequisites(tasks, 'c', ['c']).error).toMatch(/itself/)
    expect(pickPrerequisites(tasks, 'c', ['zz']).error).toMatch(/this project/)
    expect(pickPrerequisites(tasks, 'c', ['d']).error).toMatch(/this project/)
    expect(pickPrerequisites(tasks, null, ['a', 'a'])).toEqual({ stored: ['a'], changed: true })
  })

  it('keeps links to deleted tasks that a form cannot see, and limits the number', () => {
    const tasks = [t('a', ['b', 'c']), t('b', [], true), t('c')]
    expect(pickPrerequisites(tasks, 'a', [])).toEqual({ stored: ['b'], changed: true })
    expect(pickPrerequisites(tasks, 'a', ['c'])).toEqual({ stored: ['b', 'c'], changed: false })
    const many = Array.from({ length: LIMITS.prerequisites + 1 }, (_, i) => `x${i}`)
    expect(pickPrerequisites(tasks, 'a', many).error).toMatch(/or fewer/)
  })
})

describe('start dates', () => {
  it('keeps start on or before due, and brings the start along when only the due date moves earlier', async () => {
    const { a, p, add, patch } = await setup()
    const bad = await a.post(`${api}/tasks`).send({ projectId: p.id, title: 'x', start: '2026-12-10', due: '2026-12-01' })
    expect(bad.status).toBe(422)
    expect(bad.body.error.code).toBe('task.bad_dates')
    const t = await add('Draft', { start: '2026-12-01', due: '2026-12-10' })
    expect(t).toMatchObject({ start: '2026-12-01', due: '2026-12-10' })
    expect((await patch(t.id, { start: '2026-12-11' })).status).toBe(422)
    expect((await patch(t.id, { start: '2026-12-09', due: '2026-12-02' })).status).toBe(422)
    expect((await patch(t.id, { due: '2026-11-20' })).body.data).toMatchObject({ start: '2026-11-20', due: '2026-11-20' })
    expect((await patch(t.id, { due: null })).body.data).toMatchObject({ start: '2026-11-20', due: null })
    expect((await patch(t.id, { start: null })).body.data.start).toBeNull()
    expect((await add('plain')).start).toBeNull()
  })

  it('shifts the start of the next copy of a repeating task', async () => {
    const { a, add, patch } = await setup()
    const first = await add('Weekly', { start: '2099-01-01', due: '2099-01-05', recurrence: { freq: 'weekly' }, link: 'https://example.com' })
    const other = await add('Before')
    await patch(first.id, { prerequisiteIds: [other.id] })
    await a.post(`${api}/tasks/${first.id}/updates`).send({ body: 'half way' })
    await patch(first.id, { status: 'Done' })
    const next = (await a.get(`${api}/tasks`)).body.data.find((t) => t.title === 'Weekly' && t.status === 'To do')
    expect(next).toMatchObject({ start: '2099-01-08', due: '2099-01-12', link: 'https://example.com', prerequisiteIds: [], updates: [] })
  })
})

describe('prerequisites', () => {
  it('stores them, refuses loops and other projects, and never blocks finishing', async () => {
    const { a, add, patch, get } = await setup()
    const design = await add('Design')
    const build = await add('Build', { prerequisiteIds: [design.id] })
    expect(build.prerequisiteIds).toEqual([design.id])
    const loop = await patch(design.id, { prerequisiteIds: [build.id] })
    expect(loop.status).toBe(422)
    expect(loop.body.error.code).toBe('task.bad_prerequisites')
    expect(loop.body.error.message).toContain('Build')
    const elsewhere = await makeProject(a, { name: 'Other', templateKind: 'blank' })
    const foreign = (await a.post(`${api}/tasks`).send({ projectId: elsewhere.id, title: 'F' })).body.data
    expect((await patch(build.id, { prerequisiteIds: [foreign.id] })).status).toBe(422)
    expect((await patch(build.id, { status: 'Done' })).status).toBe(200)
    expect((await get(build.id)).prerequisiteIds).toEqual([design.id])
    expect((await a.get(`${api}/changes`)).body.data.some((c) => c.summary.includes('Added the task “Build”'))).toBe(true)
  })

  it('hides a deleted prerequisite, remembers it through restore, and forgets it once gone for good', async () => {
    const { a, add, patch, get } = await setup()
    const first = await add('First'); const second = await add('Second')
    const t = await add('Last', { prerequisiteIds: [first.id, second.id] })
    await a.delete(`${api}/tasks/${first.id}`)
    expect((await get(t.id)).prerequisiteIds).toEqual([second.id])
    await patch(t.id, { prerequisiteIds: [] }) // the form does not know the deleted one
    await a.post(`${api}/tasks/${first.id}/restore`)
    expect((await get(t.id)).prerequisiteIds).toEqual([first.id])
    await a.delete(`${api}/tasks/${first.id}`)
    await TaskModel.collection.updateMany({ deletedAt: { $ne: null } }, { $set: { deletedAt: new Date(0) } })
    await purgeOld()
    expect((await TaskModel.findById(t.id).lean()).prerequisiteIds).toEqual([])
    expect((await checkIntegrity()).ok).toBe(true)
  })

  it('clears them in both directions when a task moves to another project', async () => {
    const { a, add, get } = await setup()
    const first = await add('First')
    const middle = await add('Middle', { prerequisiteIds: [first.id] })
    const last = await add('Last', { prerequisiteIds: [middle.id] })
    const elsewhere = await makeProject(a, { name: 'Other', templateKind: 'blank' })
    const moved = (await a.post(`${api}/tasks/${middle.id}/move`).send({ projectId: elsewhere.id })).body.data
    expect(moved.prerequisiteIds).toEqual([])
    expect((await get(last.id)).prerequisiteIds).toEqual([])
    expect((await checkIntegrity()).ok).toBe(true)
  })
})

describe('updates, links, notes and export', () => {
  it('adds dated updates newest first, limits them, and removes one', async () => {
    const { a, add } = await setup()
    const t = await add('T')
    await a.post(`${api}/tasks/${t.id}/updates`).send({ body: 'first' })
    const two = (await a.post(`${api}/tasks/${t.id}/updates`).send({ body: ' second ' })).body.data
    expect(two.updates.map((u) => u.body)).toEqual(['second', 'first'])
    expect(two.updates[0].at).toMatch(/^\d{4}-\d{2}-\d{2}T/)
    expect((await a.post(`${api}/tasks/${t.id}/updates`).send({ body: '   ' })).status).toBe(400)
    expect((await a.post(`${api}/tasks/${t.id}/updates`).send({ body: 'x'.repeat(LIMITS.updateBody + 1) })).status).toBe(400)
    const saved = LIMITS.updates
    LIMITS.updates = 2
    expect((await a.post(`${api}/tasks/${t.id}/updates`).send({ body: 'third' })).body.error.code).toBe('limit.updates')
    LIMITS.updates = saved
    const left = (await a.delete(`${api}/tasks/${t.id}/updates/${two.updates[0].id}`)).body.data
    expect(left.updates.map((u) => u.body)).toEqual(['first'])
    expect((await a.delete(`${api}/tasks/${t.id}/updates/${two.updates[0].id}`)).status).toBe(404)
  })

  it('accepts only web addresses as a link and limits new task notes', async () => {
    const { add, patch } = await setup()
    const t = await add('T')
    expect((await patch(t.id, { link: 'javascript:alert(1)' })).status).toBe(400)
    expect((await patch(t.id, { link: 'https://example.com/doc' })).body.data.link).toBe('https://example.com/doc')
    expect((await patch(t.id, { link: '' })).body.data.link).toBe('')
    expect((await patch(t.id, { notes: 'x'.repeat(LIMITS.notes + 1) })).status).toBe(400)
    // Text written before the limit was lowered can still be saved unchanged.
    const old = 'y'.repeat(LIMITS.notes + 10)
    await TaskModel.updateOne({ _id: t.id }, { notes: old })
    expect((await patch(t.id, { notes: old, title: 'Renamed' })).status).toBe(200)
  })

  it('exports a project’s tasks as CSV with spreadsheet formulas made harmless', async () => {
    const { a, p, add } = await setup()
    const first = await add('=HYPERLINK("http://bad")', { start: '2026-12-01', due: '2026-12-05' })
    await add('Second, "quoted"', { prerequisiteIds: [first.id], notes: 'line\nbreak' })
    const csv = await a.get(`${api}/projects/${p.id}/tasks.csv`)
    expect(csv.headers['content-type']).toMatch(/text\/csv/)
    expect(csv.headers['content-disposition']).toContain('garden-tasks.csv')
    expect(csv.text).toContain('Title,Status,Priority,Blocked,Start,Due,Milestone,Waits on,Link,Notes')
    expect(csv.text).toContain('"\'=HYPERLINK(""http://bad"")",To do,normal,No,2026-12-01,2026-12-05')
    expect(csv.text).toContain('"Second, ""quoted"""')
    expect(csv.text).toContain('"line\nbreak"')
    const b = await signUp('b@example.com')
    expect((await b.get(`${api}/projects/${p.id}/tasks.csv`)).status).toBe(404)
  })
})
