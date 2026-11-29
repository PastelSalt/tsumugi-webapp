// Saves a note's text after a pause in typing. One save runs at a time; text typed meanwhile is saved next.
// Kept free of React so it can be tested.

export const SAVE_DELAY = 1500

/**
 * @param save    ({ title, body }, revision) => Promise<{ revision }>. Reject with { status: 412, current } when the
 *                note changed somewhere else.
 * @param report  (state, detail) => void, where state is 'saved' | 'dirty' | 'saving' | 'failed' | 'conflict'
 */
export function createAutosave({ initial, save, report = () => {}, delay = SAVE_DELAY, timers = globalThis }) {
  let saved = { title: initial.title, body: initial.body }
  let revision = initial.revision
  let draft = { ...saved }
  let timer = null
  let running = null
  let conflict = null

  const dirty = () => draft.title !== saved.title || draft.body !== saved.body
  const stop = () => { if (timer !== null) timers.clearTimeout(timer); timer = null }
  const later = () => { stop(); timer = timers.setTimeout(() => { timer = null; flush() }, delay) }

  async function run() {
    while (dirty() && !conflict) {
      const sending = { ...draft }
      report('saving')
      try {
        const result = await save(sending, revision)
        saved = sending
        revision = result.revision
      } catch (error) {
        if (error?.status === 412) {
          conflict = error.current
          report('conflict', conflict)
        } else report('failed', error)
        return false
      }
    }
    if (!conflict) report('saved')
    return !conflict
  }

  /** Saves what is unsaved now. Resolves true when everything is stored. */
  function flush() {
    stop()
    if (conflict) return Promise.resolve(false)
    if (!running) running = run().finally(() => { running = null })
    return running
  }

  return {
    change(next) {
      draft = { ...draft, ...next }
      if (conflict) return
      if (dirty()) { report('dirty'); later() } else { stop(); if (!running) report('saved') }
    },
    flush,
    dirty,
    draft: () => ({ ...draft }),
    /** Overwrites the other version with what is on screen. */
    keepMine() {
      if (!conflict) return flush()
      revision = conflict.revision
      saved = { title: conflict.title, body: conflict.body }
      conflict = null
      report('dirty')
      return flush()
    },
    /** Drops what was typed and takes the other version. Returns it so the screen can show it. */
    useTheirs() {
      if (!conflict) return null
      const theirs = conflict
      revision = theirs.revision
      saved = { title: theirs.title, body: theirs.body }
      draft = { ...saved }
      conflict = null
      report('saved')
      return { ...saved }
    },
    cancel: stop,
  }
}
