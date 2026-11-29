import { LIMITS } from '../config.js'
import { badRequest, notFound, unprocessable } from '../errors.js'
import { addDays, daysBetween, todayIn } from '../lib/dates.js'
import { pickPrerequisites } from '../lib/prerequisites.js'
import { nextDue } from '../lib/recurrence.js'
import { LinkModel, MilestoneModel, TaskModel } from '../models.js'
import { named, recordChange } from './changes.js'
import { checkMilestone, loadOne, loadProject, newId, scope } from './common.js'
import { checkCount, checkStorage, linkLimit, taskLimit } from './limits.js'
import { linksFor, removeLinksFor, replaceLinks, restoreLinks } from './links.js'

export function listTasks(ctx, f = {}) {
  const filter = scope(ctx)
  if (f.projectId) filter.projectId = f.projectId
  if (f.milestoneId) filter.milestoneId = f.milestoneId
  if (f.status) filter.status = { $in: [].concat(f.status) }
  if (f.priority) filter.priority = f.priority
  if (f.q) filter.title = { $regex: f.q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), $options: 'i' }
  return TaskModel.find(filter).sort({ order: 1, createdAt: 1 }).lean()
}

export const getTask = (ctx, id) => loadOne(ctx, TaskModel, id, 'That task')

async function syncLinks(ctx, task, { requirementIds }) {
  if (requirementIds) await replaceLinks(ctx, { projectId: task.projectId, relation: 'implements', type: 'Task', id: task._id, otherType: 'Requirement', otherIds: requirementIds })
}

const tooLong = () => badRequest('Some fields need attention.', [{ path: 'notes', code: 'too_big', message: `Task notes can hold up to ${LIMITS.notes.toLocaleString('en-US')} characters. Put longer writing in a note.` }])
const badDates = () => unprocessable('task.bad_dates', 'The start date cannot be after the due date.')

/** Every task of the project, deleted ones included, as the prerequisite rules see them. */
async function linkedTasks(ctx, projectId) {
  const rows = await TaskModel.find({ workspaceId: ctx.workspaceId, projectId }).select('title deletedAt prerequisiteIds').lean()
  return rows.map((t) => ({ id: String(t._id), title: t.title, deleted: Boolean(t.deletedAt), needs: (t.prerequisiteIds ?? []).map(String) }))
}

async function checkPrerequisites(ctx, projectId, taskId, wanted) {
  const result = pickPrerequisites(await linkedTasks(ctx, projectId), taskId ? String(taskId) : null, wanted)
  if (result.error) throw unprocessable('task.bad_prerequisites', result.error)
  return result
}

export async function createTask(ctx, input) {
  const project = await loadProject(ctx, input.projectId, { write: true })
  const { requirementIds, prerequisiteIds, ...fields } = input
  if ((fields.notes?.length ?? 0) > LIMITS.notes) throw tooLong()
  if (fields.start && fields.due && fields.start > fields.due) throw badDates()
  await checkCount(ctx, TaskModel, taskLimit())
  await checkStorage(ctx, fields)
  if (requirementIds?.length) await checkCount(ctx, LinkModel, linkLimit(new Set(requirementIds).size))
  const milestoneId = await checkMilestone(ctx, MilestoneModel, project._id, fields.milestoneId)
  const needs = prerequisiteIds?.length ? (await checkPrerequisites(ctx, project._id, null, prerequisiteIds)).stored : []
  const last = await TaskModel.findOne(scope(ctx, { projectId: project._id })).sort({ order: -1 }).select('order').lean()
  const status = fields.status ?? 'To do'
  const task = await TaskModel.create({
    ...fields, milestoneId, prerequisiteIds: needs, workspaceId: ctx.workspaceId, order: (last?.order ?? 0) + 1,
    ...(status === 'Done' ? { completedAt: new Date(), blocked: false } : {}),
  })
  await syncLinks(ctx, task, { requirementIds })
  await recordChange(ctx, { projectId: project._id, recordType: 'Task', recordId: task._id, action: 'created', summary: `Added the task ${named(task.title)}`, requirementIds: requirementIds ?? [], taskIds: [task._id] })
  return task.toObject()
}

const describe = (task, set) => {
  if (set.status && set.status !== task.status) return set.status === 'Done' ? `Marked ${named(task.title)} done` : set.status === 'Doing' ? `Started ${named(task.title)}` : `Moved ${named(task.title)} back to To do`
  const dueMoved = set.due !== undefined && set.due !== task.due
  const startMoved = set.start !== undefined && set.start !== (task.start ?? null)
  if (dueMoved && startMoved && set.start && set.due) return `Scheduled ${named(task.title)} from ${set.start} to ${set.due}`
  if (dueMoved) return set.due ? `Set ${named(task.title)} due ${set.due}` : `Removed the date from ${named(task.title)}`
  if (startMoved) return set.start ? `Set ${named(task.title)} to start ${set.start}` : `Removed the start date from ${named(task.title)}`
  if (set.priority && set.priority !== task.priority) return set.priority === 'high' ? `Made ${named(task.title)} high priority` : `Removed high priority from ${named(task.title)}`
  if (set.blocked !== undefined && set.blocked !== task.blocked) return set.blocked ? `Marked ${named(task.title)} blocked` : `Unblocked ${named(task.title)}`
  if (set.title && set.title !== task.title) return `Renamed ${named(task.title)} to ${named(set.title)}`
  return null // cosmetic edits (notes, subtasks, order, link) are not worth a history entry
}

export async function updateTask(ctx, id, patch) {
  const task = await loadOne(ctx, TaskModel, id, 'That task')
  await loadProject(ctx, task.projectId, { write: true })
  const { requirementIds, prerequisiteIds, ...set } = patch
  if (set.notes !== undefined && set.notes !== task.notes && set.notes.length > LIMITS.notes) throw tooLong()
  if (set.milestoneId !== undefined) set.milestoneId = await checkMilestone(ctx, MilestoneModel, task.projectId, set.milestoneId)
  const start = set.start !== undefined ? set.start : task.start
  const due = set.due !== undefined ? set.due : task.due
  if (start && due && start > due) {
    if (set.start !== undefined) throw badDates()
    set.start = due // rescheduling to before the start (for example "Today") brings the start along
  }
  let waitingChanged = false
  if (prerequisiteIds) {
    const picked = await checkPrerequisites(ctx, task.projectId, task._id, prerequisiteIds)
    set.prerequisiteIds = picked.stored
    waitingChanged = picked.changed
  }
  if (set.status === 'Done' && task.status !== 'Done') { set.completedAt = new Date(); set.blocked = false }
  if (set.status && set.status !== 'Done') set.completedAt = null
  if (set.status === 'Done') set.blocked = false
  await checkStorage(ctx, Object.fromEntries(['title', 'notes', 'subtasks', 'link'].filter((k) => set[k] !== undefined).map((k) => [k, set[k]])), task)
  await syncLinks(ctx, task, { requirementIds }) // first, so a refused link changes nothing
  const updated = await TaskModel.findOneAndUpdate(scope(ctx, { _id: id }), { $set: set }, { returnDocument: 'after' }).lean()
  if (set.status === 'Done' && task.status !== 'Done' && task.recurrence) await spawnNext(ctx, updated)
  const summary = describe(task, set) ?? (waitingChanged ? `Changed what ${named(task.title)} waits on` : requirementIds ? `Changed what ${named(task.title)} is linked to` : null)
  if (summary) await recordChange(ctx, { projectId: task.projectId, recordType: 'Task', recordId: task._id, action: 'updated', summary, taskIds: [task._id] })
  return updated
}

/* ---------- progress updates ---------- */
export async function addUpdate(ctx, id, text) {
  const task = await loadOne(ctx, TaskModel, id, 'That task')
  await loadProject(ctx, task.projectId, { write: true })
  const full = () => unprocessable('limit.updates', `A task can hold up to ${LIMITS.updates} updates. Remove an old one first.`)
  if ((task.updates?.length ?? 0) >= LIMITS.updates) throw full()
  await checkStorage(ctx, { text })
  // The query repeats the limit so that two saves at once cannot pass it.
  const updated = await TaskModel.findOneAndUpdate(
    scope(ctx, { _id: id, [`updates.${LIMITS.updates - 1}`]: { $exists: false } }),
    { $push: { updates: { body: text, at: new Date() } } },
    { returnDocument: 'after' },
  ).lean()
  if (!updated) throw full()
  await recordChange(ctx, { projectId: task.projectId, recordType: 'Task', recordId: task._id, action: 'updated', summary: `Added a progress update to ${named(task.title)}`, taskIds: [task._id] })
  return updated
}

export async function removeUpdate(ctx, id, updateId) {
  const task = await loadOne(ctx, TaskModel, id, 'That task')
  await loadProject(ctx, task.projectId, { write: true })
  if (!(task.updates ?? []).some((u) => String(u._id) === updateId)) throw notFound('That update')
  return TaskModel.findOneAndUpdate(scope(ctx, { _id: id }), { $pull: { updates: { _id: updateId } } }, { returnDocument: 'after' }).lean()
}

export async function deleteTask(ctx, id) {
  const task = await loadOne(ctx, TaskModel, id, 'That task')
  await loadProject(ctx, task.projectId, { write: true })
  const batchId = newId()
  await TaskModel.updateOne(scope(ctx, { _id: id }), { deletedAt: new Date(), deletedBatchId: batchId })
  await removeLinksFor(ctx, { $or: [{ 'a.id': task._id }, { 'b.id': task._id }] }, batchId)
  await recordChange(ctx, { projectId: task.projectId, recordType: 'Task', recordId: task._id, action: 'deleted', summary: `Deleted the task ${named(task.title)}` })
  return { batchId: String(batchId) }
}

/** Restores a deleted task (powers Undo for deletes). */
export async function restoreTask(ctx, id) {
  const task = await TaskModel.findOne({ workspaceId: ctx.workspaceId, _id: id, deletedAt: { $ne: null } }).lean()
  if (!task) throw notFound('That deleted task')
  await loadProject(ctx, task.projectId, { write: true })
  await TaskModel.updateOne({ _id: id }, { deletedAt: null, deletedBatchId: null })
  await restoreLinks(ctx, task.deletedBatchId)
  return TaskModel.findById(id).lean()
}

/** Repeating tasks: finishing one creates the next occurrence right away (PLAN-B-19 "on complete" mode). */
async function spawnNext(ctx, done) {
  const mine = (await linksFor(ctx, 'Task', [done._id])).get(String(done._id)) ?? {}
  const requirementIds = mine['implements:Requirement'] ?? []
  try {
    await checkCount(ctx, TaskModel, taskLimit())
    if (requirementIds.length) await checkCount(ctx, LinkModel, linkLimit(requirementIds.length))
    await checkStorage(ctx, { title: done.title, notes: done.notes, subtasks: done.subtasks })
  } catch (error) {
    // Finishing the task must still succeed; History explains why no next one appeared.
    await recordChange(ctx, { projectId: done.projectId, recordType: 'Task', recordId: done._id, summary: `Could not schedule the next ${named(done.title)}: ${error.message}`, taskIds: [done._id] })
    return
  }
  const base = done.due ?? todayIn(ctx.timeZone)
  let due = nextDue(base, done.recurrence)
  const today = todayIn(ctx.timeZone)
  while (due < today) due = nextDue(due, done.recurrence) // never create an occurrence already overdue
  const start = done.start && done.due ? addDays(due, -daysBetween(done.start, done.due)) : null
  const last = await TaskModel.findOne(scope(ctx, { projectId: done.projectId })).sort({ order: -1 }).select('order').lean()
  const next = await TaskModel.create({
    workspaceId: ctx.workspaceId, projectId: done.projectId, milestoneId: done.milestoneId, title: done.title, notes: done.notes, status: 'To do', priority: done.priority,
    start, due, link: done.link ?? '', subtasks: done.subtasks.map((s) => ({ text: s.text, done: false })), recurrence: done.recurrence, seriesId: done.seriesId ?? done._id, order: (last?.order ?? 0) + 1,
  })
  await syncLinks(ctx, next, { requirementIds })
  await recordChange(ctx, { projectId: done.projectId, recordType: 'Task', recordId: next._id, action: 'created', summary: `Scheduled the next ${named(done.title)} for ${due}`, taskIds: [next._id] })
}
