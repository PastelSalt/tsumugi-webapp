// Autosave and clickable addresses. Run with `npm test` (Node's test runner).
import test from 'node:test'
import assert from 'node:assert/strict'
import { createAutosave } from '../src/pages/workspace/data/autosave.js'
import { linkPieces } from '../src/pages/workspace/data/links.js'

/** Timers that run only when told to. */
function fakeTimers() {
  let next = 1
  const waiting = new Map()
  return {
    setTimeout: (fn) => { waiting.set(next, fn); return next++ },
    clearTimeout: (id) => waiting.delete(id),
    run: () => { const all = [...waiting.values()]; waiting.clear(); all.forEach((fn) => fn()) },
    get size() { return waiting.size },
  }
}
const settle = () => new Promise((resolve) => setImmediate(resolve))
const start = (save) => {
  const timers = fakeTimers()
  const states = []
  const saver = createAutosave({ initial: { title: 'T', body: '', revision: 1 }, save, report: (s) => states.push(s), timers })
  return { saver, timers, states }
}

test('saves once after a pause, with the revision it last saw', async () => {
  const calls = []
  const { saver, timers, states } = start(async (draft, revision) => { calls.push([draft.body, revision]); return { revision: revision + 1 } })
  saver.change({ body: 'a' })
  saver.change({ body: 'ab' })
  assert.equal(timers.size, 1)
  assert.equal(calls.length, 0)
  timers.run()
  await settle()
  saver.change({ body: 'abc' })
  await saver.flush()
  assert.deepEqual(calls, [['ab', 1], ['abc', 2]])
  assert.equal(states.at(-1), 'saved')
  assert.equal(saver.dirty(), false)
})

test('does not save text that is back to what is stored', async () => {
  let calls = 0
  const { saver, timers } = start(async () => { calls += 1; return { revision: 2 } })
  saver.change({ body: 'a' })
  saver.change({ body: '' })
  timers.run()
  await saver.flush()
  assert.equal(calls, 0)
})

test('runs one save at a time and then saves what was typed meanwhile', async () => {
  const calls = []
  let release
  const { saver } = start((draft, revision) => new Promise((resolve) => { calls.push(draft.body); release = () => resolve({ revision: revision + 1 }) }))
  saver.change({ body: 'one' })
  const first = saver.flush()
  saver.change({ body: 'two' })
  saver.flush()
  assert.deepEqual(calls, ['one'])
  release()
  await settle()
  assert.deepEqual(calls, ['one', 'two'])
  release()
  assert.equal(await first, true)
  assert.equal(saver.dirty(), false)
})

test('keeps the text after a failure and saves it on retry', async () => {
  let fail = true
  const { saver, states } = start(async (_d, revision) => { if (fail) throw new Error('offline'); return { revision: revision + 1 } })
  saver.change({ body: 'keep me' })
  assert.equal(await saver.flush(), false)
  assert.equal(states.at(-1), 'failed')
  assert.equal(saver.draft().body, 'keep me')
  fail = false
  assert.equal(await saver.flush(), true)
})

test('on a conflict, keeps mine over theirs or takes theirs', async () => {
  const conflict = Object.assign(new Error('changed'), { status: 412, current: { title: 'T', body: 'theirs', revision: 7 } })
  const calls = []
  let refuse = true
  const make = () => start(async (draft, revision) => { calls.push([draft.body, revision]); if (refuse) throw conflict; return { revision: revision + 1 } })

  const mine = make()
  mine.saver.change({ body: 'mine' })
  assert.equal(await mine.saver.flush(), false)
  mine.saver.change({ body: 'mine, longer' })
  assert.equal(mine.timers.size, 0, 'nothing is saved until the person chooses')
  refuse = false
  assert.equal(await mine.saver.keepMine(), true)
  assert.deepEqual(calls.at(-1), ['mine, longer', 7])

  refuse = true
  const theirs = make()
  theirs.saver.change({ body: 'mine' })
  await theirs.saver.flush()
  assert.equal(theirs.saver.useTheirs().body, 'theirs')
  assert.equal(theirs.saver.dirty(), false)
})

test('only web addresses become links, without the punctuation after them', () => {
  const pieces = linkPieces('See https://example.com/a_(b), or (http://x.test/y). javascript:alert(1) ftp://no https:// done')
  assert.deepEqual(pieces.filter((p) => p.href).map((p) => p.href), ['https://example.com/a_(b)', 'http://x.test/y'])
  assert.equal(pieces.map((p) => p.text).join(''), 'See https://example.com/a_(b), or (http://x.test/y). javascript:alert(1) ftp://no https:// done')
  assert.deepEqual(linkPieces(''), [])
})
