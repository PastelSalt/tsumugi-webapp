import { LIMITS } from '../config.js'
import { unprocessable } from '../errors.js'
import { MilestoneModel, NoteModel, ProjectModel, RequirementModel, TaskModel } from '../models.js'

// Per-account limits (PLAN-E-01 section 6). Live records count against a limit. Deleted records stay for 30 days,
// so they get an equal allowance on top; this stops create-and-delete loops from filling the database.
export async function checkCount(ctx, Model, { limit, adding = 1, code, message, where = {} }) {
  const live = await Model.countDocuments({ ...where, workspaceId: ctx.workspaceId, deletedAt: null })
  if (live + adding > limit) throw unprocessable(code, message)
  const all = await Model.countDocuments({ ...where, workspaceId: ctx.workspaceId })
  if (all + adding > limit * 2) throw unprocessable(code, `${message} Recently deleted items count too until they are removed after 30 days.`)
}

export const taskLimit = () => ({ limit: LIMITS.tasks, code: 'limit.tasks', message: `You can keep up to ${LIMITS.tasks} tasks. Delete some you no longer need.` })
export const projectLimit = () => ({ limit: LIMITS.projects, code: 'limit.projects', message: `You can keep up to ${LIMITS.projects} projects. Delete one you no longer need.` })

export const linkLimit = (adding) => ({ limit: LIMITS.links, adding, where: { relation: 'implements' }, code: 'limit.links', message: `You can keep up to ${LIMITS.links} links between requirements and tasks. Remove some you no longer need.` })

// The one limit that holds whatever is stored: everything a person wrote, in bytes. History is limited separately.
const CONTENT = [ProjectModel, MilestoneModel, TaskModel, RequirementModel, NoteModel]

export async function storedBytes(ctx) {
  const rows = await Promise.all(CONTENT.map((Model) => Model.aggregate([
    { $match: { workspaceId: ctx.workspaceId } },
    { $group: { _id: null, all: { $sum: { $bsonSize: '$$ROOT' } }, live: { $sum: { $cond: [{ $eq: [{ $ifNull: ['$deletedAt', null] }, null] }, { $bsonSize: '$$ROOT' }, 0] } } } },
  ])))
  return rows.reduce((total, [row]) => ({ all: total.all + (row?.all ?? 0), live: total.live + (row?.live ?? 0) }), { all: 0, live: 0 })
}

const size = (value) => (value === undefined ? 0 : Buffer.byteLength(JSON.stringify(value)))

/**
 * Refuses a write that would make the account store more than it may. `incoming` is what is being written;
 * `existing` is the record it changes, so that shortening or ticking something off is never refused.
 */
export async function checkStorage(ctx, incoming, existing) {
  const adding = Object.entries(incoming).reduce((sum, [key, value]) => sum + size(value) - size(existing?.[key]), 0)
  if (adding <= 0) return
  const used = await storedBytes(ctx)
  if (used.live + adding <= LIMITS.accountBytes && used.all + adding <= LIMITS.accountBytes * 2) return
  throw unprocessable('limit.storage', `Your account is full: up to ${Math.round(LIMITS.accountBytes / (1024 * 1024))} MB of your own writing. Shorten or delete something. Recently deleted items count until they are removed after 30 days.`)
}
