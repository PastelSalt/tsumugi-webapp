// Rules for tasks that need other tasks first (PLAN-E-01 section 10), adapted from the owner's Resync project.
import { LIMITS } from '../config.js'

/**
 * @typedef {{ id: string, title: string, deleted: boolean, needs: string[] }} LinkedTask
 * `needs` is everything stored as needed first, including tasks that are deleted.
 */

/** Whether `from` needs `target`, directly or through other tasks. */
export function dependsOn(tasks, from, target) {
  const needs = new Map(tasks.map((t) => [t.id, t.needs]))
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

/**
 * Checks the prerequisites picked for a task and works out what to store. `tasks` is every task of the project;
 * `taskId` is null for a new task. A form only knows live tasks, so links to deleted ones are kept whatever was picked.
 * @returns {{ stored: string[], changed: boolean } | { error: string }}
 */
export function pickPrerequisites(tasks, taskId, wanted) {
  const picked = [...new Set(wanted)]
  if (picked.length > LIMITS.prerequisites) return { error: `Pick ${LIMITS.prerequisites} tasks or fewer.` }
  const byId = new Map(tasks.map((t) => [t.id, t]))
  const current = (taskId ? byId.get(taskId)?.needs : undefined) ?? []
  const added = picked.filter((id) => !current.includes(id))
  for (const id of added) {
    if (id === taskId) return { error: 'A task cannot need itself.' }
    const other = byId.get(id)
    if (!other || other.deleted) return { error: 'Pick tasks from this project.' }
    if (taskId && dependsOn(tasks, id, taskId)) return { error: `“${other.title}” already needs this task, so this would make a loop.` }
  }
  const live = (id) => byId.get(id)?.deleted === false
  const kept = current.filter((id) => !live(id) || picked.includes(id))
  const stored = [...kept, ...added]
  const changed = added.length > 0 || kept.length !== current.length
  return { stored, changed }
}
