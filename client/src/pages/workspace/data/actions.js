import { DEMO_TODAY, addDays, formatDate } from './format'
import { changeTask, notify } from './store'

// Task actions used by rows, panels, and the keyboard. Each one changes the in-memory session only and shows an
// Undo toast. The wording always says what changed, so the toast reads on its own.

export function setStatus(task, status) {
  if (task.status === status) return
  changeTask(task.id, { status }, status === 'Done' ? `Marked done: ${task.title}` : status === 'Doing' ? `Started: ${task.title}` : `Moved back to To do: ${task.title}`)
}

export function toggleDone(task) {
  setStatus(task, task.status === 'Done' ? 'To do' : 'Done')
}

export function moveToTomorrow(task) {
  const due = addDays(1)
  if (task.due === due) return
  changeTask(task.id, { due }, `Moved to tomorrow (${formatDate(due)}): ${task.title}`)
}

export function setDue(task, due) {
  if ((task.due || '') === (due || '')) return
  changeTask(task.id, { due: due || null }, due ? `Due ${due === DEMO_TODAY ? 'today' : formatDate(due)}: ${task.title}` : `Date removed: ${task.title}`)
}

export function setStart(task, start) {
  if ((task.start || '') === (start || '')) return
  if (start && task.due && start > task.due) { notify('The start date cannot be after the due date.', { error: true }); return }
  changeTask(task.id, { start: start || null }, start ? `Starts ${formatDate(start)}: ${task.title}` : `Start date removed: ${task.title}`)
}

/** Both dates at once, as dragging a bar on the chart does. */
export function setDates(task, start, due) {
  if (task.due === due && (task.start || task.due) === start) return
  // A one-day task that never had a start keeps none.
  const nextStart = !task.start && start === due ? null : start
  changeTask(task.id, { start: nextStart, due }, `Moved to ${start === due ? formatDate(due) : `${formatDate(start)} – ${formatDate(due)}`}: ${task.title}`)
}

export function setMilestone(task, milestoneId, name) {
  if ((task.milestoneId || null) === (milestoneId || null)) return
  changeTask(task.id, { milestoneId: milestoneId || null }, `Moved to ${name}: ${task.title}`)
}

export function setPrerequisites(task, prerequisiteIds) {
  changeTask(task.id, { prerequisiteIds }, `Changed what it waits on: ${task.title}`)
}

export function setLink(task, link) {
  const value = link.trim()
  if ((task.link || '') === value) return true
  if (value && !/^https?:\/\/\S+$/i.test(value)) { notify('Enter a web address that starts with http:// or https://.', { error: true }); return false }
  changeTask(task.id, { link: value }, value ? `Link saved: ${task.title}` : `Link removed: ${task.title}`)
  return true
}

export function toggleBlocked(task) {
  changeTask(task.id, { blocked: !task.blocked }, task.blocked ? `Unblocked: ${task.title}` : `Marked blocked: ${task.title}`)
}

export function togglePriority(task) {
  const high = task.priority === 'high'
  changeTask(task.id, { priority: high ? 'normal' : 'high' }, high ? `High priority removed: ${task.title}` : `High priority: ${task.title}`)
}
