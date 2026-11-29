// Rules about task dates and order, kept free of React so they can be tested. The server enforces the same rules
// (Server/src/lib/prerequisites.js); the screen uses these so that it never offers a choice that would be refused.

/** Rescheduling a task to before its start (for example "Today") brings the start along, as the server does. */
export function fitDates(task, patch) {
  if (!('due' in patch) || 'start' in patch) return patch
  return patch.due && task.start && task.start > patch.due ? { ...patch, start: patch.due } : patch
}

/** Whether task `from` needs `target`, directly or through other tasks. */
export function dependsOn(tasks, from, target) {
  const needs = new Map(tasks.map((t) => [t.id, t.prerequisiteIds ?? []]))
  const seen = new Set()
  const waiting = [from]
  while (waiting.length) {
    for (const id of needs.get(waiting.pop()) ?? []) {
      if (id === target) return true
      if (!seen.has(id)) {
        seen.add(id)
        waiting.push(id)
      }
    }
  }
  return false
}

/** Tasks that `task` may be told to wait for: same project, not itself, not already picked, and no loop. */
export function pickable(task, tasks) {
  const mine = tasks.filter((t) => t.projectId === task.projectId)
  return mine.filter((t) => t.id !== task.id && !(task.prerequisiteIds ?? []).includes(t.id) && !dependsOn(mine, t.id, task.id))
}

/** The tasks that must still be finished first. They inform and never block. */
export const waitingOn = (task, tasks) => (task.prerequisiteIds ?? []).map((id) => tasks.find((t) => t.id === id)).filter((t) => t && t.status !== 'Done')

/** Open tasks of a project due after the project's end date. */
export const pastEnd = (project, tasks) => (project.end ? tasks.filter((t) => t.projectId === project.id && t.status !== 'Done' && t.due && t.due > project.end) : [])
