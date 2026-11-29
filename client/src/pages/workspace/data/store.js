import { useSyncExternalStore } from 'react'
import * as base from './fixtures'
import { api, ApiError } from '../../../lib/api'
import { sessionEnded } from '../../../lib/session'
import { DEMO_NOW, DEMO_TODAY, setToday } from './format'
import { fitDates } from './plan'

// Two modes share this store:
//  - Demo mode (no account): sample data from fixtures.js. Quick add, templates, notes, and task changes are
//    session-only and lost on reload (PLAN-A-04L).
//  - Live mode (signed in): the whole workspace is loaded from the API as one snapshot (GET /workspace/snapshot) and
//    held here, so the existing selectors keep working. Changes are saved to the server and the snapshot is refreshed.
//    Note bodies are not part of the snapshot; the note editor loads them one at a time.
// PLAN-B-17 describes the cut-over; the snapshot approach is the MVP bridge.

const emptySession = () => ({ projects: [], milestones: [], tasks: [], notes: [] })
let live = null          // snapshot when connected to the API
let liveStatus = 'idle'  // idle | loading | ready | failed
let session = emptySession()
let edits = {}           // demo mode: in-session changes to tasks, by id
let noteEdits = {}       // demo mode: in-session changes to notes, by id
let removedNotes = new Set()
let history = []         // undo stack of { id, message, revert }, at most HISTORY_LIMIT entries
let toast = null         // { key, message, canUndo, error } shown by components/Toast.jsx
let toastSeq = 0
const HISTORY_LIMIT = 20
let sequence = 0
let version = 0
let cache = null
const listeners = new Set()

const build = () => live ?? ({
  projects: [...base.projects, ...session.projects],
  milestones: [...base.milestones, ...session.milestones].map((m) => m),
  tasks: [...base.tasks, ...session.tasks].map((task) => (edits[task.id] ? { ...task, ...edits[task.id], edited: true } : task)),
  requirements: base.requirements,
  notes: [...base.notes, ...session.notes].filter((n) => !removedNotes.has(n.id)).map((n) => (noteEdits[n.id] ? { ...n, ...noteEdits[n.id], edited: true } : n)),
  changes: base.changes,
})

/** Current merged data. Selectors read from here so session additions show up everywhere. */
export const data = () => (cache ||= build())
export const isLive = () => live !== null

const emit = () => {
  cache = null
  version += 1
  listeners.forEach((listener) => listener())
}

const subscribe = (listener) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

/** Re-renders the caller whenever data changes. */
export const useStoreVersion = () => useSyncExternalStore(subscribe, () => version)

export const sessionCount = () => session.tasks.length + session.projects.length + session.notes.length + removedNotes.size + Object.keys(edits).length + Object.keys(noteEdits).length

/* ---------- Toast ---------- */
const toastListeners = new Set()
const emitToast = () => toastListeners.forEach((listener) => listener())
export const subscribeToast = (listener) => { toastListeners.add(listener); return () => toastListeners.delete(listener) }
export const getToast = () => toast
export const dismissToast = () => { toast = null; emitToast() }
export const notify = (message, { canUndo = false, error = false } = {}) => { toast = { key: ++toastSeq, message, canUndo, error }; emitToast() }

/* ---------- Live mode ---------- */
export async function loadLive() {
  live = await api.get('/workspace/snapshot')
  setToday(live.today)
  liveStatus = 'ready'
  emit()
}
export const useLiveStatus = () => useSyncExternalStore(subscribe, () => liveStatus)
/** Loads the workspace once after sign-in; the status is observable through useLiveStatus(). */
export function ensureLive() {
  if (liveStatus === 'loading' || liveStatus === 'ready') return
  liveStatus = 'loading'
  emit()
  loadLive().catch(() => { liveStatus = 'failed'; emit() })
}
export const refresh = () => loadLive().catch(handle)
export function leaveLive() { live = null; liveStatus = 'idle'; history = []; toast = null; emit(); emitToast() }

/** Shows a plain message for a failed request; a 401 means the session ended elsewhere. */
export function handle(error) {
  if (error instanceof ApiError && error.status === 401) { sessionEnded(); return }
  notify(error instanceof ApiError ? error.message : 'Something went wrong. Please try again.', { error: true })
}

/** Runs a saving call, refreshes the snapshot, and shows `message`. Returns the result, or undefined if it failed. */
export async function act(fn, message) {
  try {
    const result = await fn()
    await loadLive()
    if (message) notify(message)
    return result ?? true
  } catch (error) {
    handle(error)
    return undefined
  }
}

const mapTasks = (fn) => { live = { ...live, tasks: live.tasks.map(fn) }; emit() }
let refreshTimer = 0
const refreshSoon = () => { window.clearTimeout(refreshTimer); refreshTimer = window.setTimeout(() => refresh(), 500) }

/* ---------- Undo ---------- */
function remember(id, message, revert) {
  history = [...history.slice(-(HISTORY_LIMIT - 1)), { id, message, revert }]
  notify(message, { canUndo: true })
}
export const canUndo = () => history.length > 0
/** Changes made in this visit, newest first (for the Home list). */
export const getHistory = () => [...history].reverse()

/** Reverts the most recent change. Returns the revert message, or null when there is nothing to undo. */
export function undoLast() {
  const entry = history[history.length - 1]
  if (!entry) return null
  history = history.slice(0, -1)
  entry.revert()
  notify('Change undone', { canUndo: history.length > 0 })
  return 'Change undone'
}

/* ---------- Adding ---------- */
const blankTask = { projectId: 'project-garden', milestoneId: null, title: 'Untitled task', notes: '', status: 'To do', priority: 'normal', start: null, due: null, blocked: false, subtasks: [], prerequisiteIds: [], updates: [], link: '', requirementIds: [], changeIds: [] }

export function addTask(partial) {
  const id = live ? `tmp-${++sequence}` : `s-t${++sequence}`
  const task = { ...blankTask, id, ...partial }
  if (!live) {
    session = { ...session, tasks: [...session.tasks, { ...task, session: true }] }
    emit()
    return id
  }
  live = { ...live, tasks: [...live.tasks, task] }
  emit()
  api.post('/tasks', { projectId: task.projectId, title: task.title, priority: task.priority, due: task.due })
    .then((saved) => { mapTasks((t) => (t.id === id ? saved : t)); refreshSoon() })
    .catch((error) => { live = { ...live, tasks: live.tasks.filter((t) => t.id !== id) }; emit(); handle(error) })
  return id
}

/** Demo mode only: a project from a template that lives for this visit. */
export function addProject(project, milestones = [], tasks = []) {
  const id = `s-p${++sequence}`
  const stamp = { updatedAt: DEMO_TODAY, lastOpenedAt: DEMO_NOW, session: true }
  session = {
    ...session,
    projects: [...session.projects, { id, tone: 'pink', tags: [], objective: '', description: '', start: DEMO_TODAY, end: '2027-02-12', phaseIndex: 0, ...project, ...stamp }],
    milestones: [...session.milestones, ...milestones.map((m, i) => ({ id: `s-m${++sequence}`, projectId: id, description: '', start: DEMO_TODAY, phase: 0, afterId: null, ...m, session: true, order: i }))],
    tasks: [...session.tasks, ...tasks.map((t) => ({ ...blankTask, id: `s-t${++sequence}`, projectId: id, session: true, ...t }))],
  }
  emit()
  return id
}

/** Live mode: creates a project (optionally from a template) on the server and returns its id. */
export async function createProject(input) {
  try {
    const project = await api.post('/projects', input)
    await loadLive()
    return project.id
  } catch (error) { handle(error); return null }
}

export function resetSession() {
  session = emptySession()
  edits = {}
  noteEdits = {}
  removedNotes = new Set()
  history = []
  toast = null
  emit()
  emitToast()
}

/* ---------- Notes ---------- */
const stamp = () => ({ updatedAt: DEMO_TODAY, editedAt: DEMO_NOW })

/** Creates an empty note and returns its id (null if the server refused). */
export async function createNote({ projectId = null } = {}) {
  if (!live) {
    const id = `s-n${++sequence}`
    session = { ...session, notes: [...session.notes, { id, projectId, title: 'Untitled note', body: '', tags: [], pinned: false, revision: 1, createdAt: DEMO_TODAY, ...stamp(), session: true }] }
    emit()
    return id
  }
  try {
    const note = await api.post('/notes', projectId ? { projectId } : {})
    await loadLive()
    return note.id
  } catch (error) { handle(error); return null }
}

/** Demo mode: keeps a note's changes in memory. */
export function editDemoNote(id, patch) {
  noteEdits = { ...noteEdits, [id]: { ...(noteEdits[id] || {}), ...patch, ...stamp() } }
  emit()
}

/** Live mode: puts a saved note into the list without downloading the whole workspace again. */
export function putLiveNote(saved) {
  if (!live) return
  const summary = { ...saved }
  delete summary.body
  live = { ...live, notes: live.notes.map((n) => (n.id === saved.id ? summary : n)) }
  emit()
}

export async function deleteNote(note) {
  const message = `Deleted the note: ${note.title}`
  if (!live) {
    removedNotes = new Set([...removedNotes, note.id])
    emit()
    remember(note.id, message, () => { removedNotes = new Set([...removedNotes].filter((x) => x !== note.id)); emit() })
    return true
  }
  try {
    await api.delete(`/notes/${note.id}`)
    await loadLive()
    remember(note.id, message, () => act(() => api.post(`/trash/note/${note.id}/restore`)))
    return true
  } catch (error) { handle(error); return false }
}

/* ---------- Task changes with Undo ---------- */
// Only these fields are saved by task actions; everything else goes through the edit dialog.
const PATCHABLE = ['status', 'due', 'start', 'blocked', 'priority', 'milestoneId', 'prerequisiteIds', 'link']

/** Applies `patch` to a task and records how to undo it. `message` is shown in the toast. */
export function changeTask(id, requested, message) {
  const task = data().tasks.find((t) => t.id === id)
  if (!task) return
  const patch = fitDates(task, requested)
  if (!live) {
    const before = edits[id]
    edits = { ...edits, [id]: { ...(before || {}), ...patch } }
    emit()
    remember(id, message, () => {
      const next = { ...edits }
      if (before === undefined) delete next[id]
      else next[id] = before
      edits = next
      emit()
    })
    return
  }
  const before = Object.fromEntries(Object.keys(patch).filter((k) => PATCHABLE.includes(k)).map((k) => [k, task[k] ?? null]))
  if ('link' in before) before.link ??= ''
  const entry = { id, message, revert: () => { mapTasks((t) => (t.id === id ? { ...t, ...before } : t)); saveTask(id, before, {}) } }
  history = [...history.slice(-(HISTORY_LIMIT - 1)), entry]
  mapTasks((t) => (t.id === id ? { ...t, ...patch } : t))
  notify(message, { canUndo: true })
  saveTask(id, patch, before, entry)
}

function saveTask(id, patch, before, entry) {
  api.patch(`/tasks/${id}`, patch)
    .then((saved) => { mapTasks((t) => (t.id === id ? saved : t)); refreshSoon() })
    .catch((error) => { mapTasks((t) => (t.id === id ? { ...t, ...before } : t)); history = history.filter((h) => h !== entry); handle(error) })
}

/* ---------- Progress updates on a task ---------- */
export async function addUpdate(task, body) {
  if (!live) {
    const entry = { id: `s-u${++sequence}`, body, at: DEMO_NOW }
    edits = { ...edits, [task.id]: { ...(edits[task.id] || {}), updates: [entry, ...task.updates] } }
    emit()
    return true
  }
  return Boolean(await act(() => api.post(`/tasks/${task.id}/updates`, { body }), 'Update added'))
}

export async function removeUpdate(task, updateId) {
  if (!live) {
    edits = { ...edits, [task.id]: { ...(edits[task.id] || {}), updates: task.updates.filter((u) => u.id !== updateId) } }
    emit()
    return true
  }
  return Boolean(await act(() => api.delete(`/tasks/${task.id}/updates/${updateId}`), 'Update removed'))
}
