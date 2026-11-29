import { clean } from '../lib/serialize.js'
import { localDate, localIso } from '../lib/dates.js'
import { TaskModel } from '../models.js'
import { changeIdsFor } from './changes.js'
import { idsOf, linksFor } from './links.js'

// Maps stored records to the shapes the frontend already uses (client/src/pages/workspace/data/fixtures.js),
// so REST responses and the workspace snapshot are interchangeable. Dates for display are in the user's time zone.

export const shapeProject = (ctx, p) => ({
  ...clean({ ...p, updatedAt: undefined, lastOpenedAt: undefined, createdAt: undefined }),
  updatedAt: localDate(p.updatedAt, ctx.timeZone),
  lastOpenedAt: localIso(p.lastOpenedAt ?? p.updatedAt, ctx.timeZone),
  archived: Boolean(p.archivedAt),
  archivedAt: p.archivedAt ? localDate(p.archivedAt, ctx.timeZone) : null,
})

export const shapeMilestone = (_ctx, m) => ({ ...clean({ ...m, createdAt: undefined, updatedAt: undefined, doneAt: undefined }), done: Boolean(m.done), blocked: Boolean(m.blocked), afterId: m.afterId ? String(m.afterId) : null })

export async function shapeTasks(ctx, tasks) {
  const ids = tasks.map((t) => t._id)
  const wanted = tasks.flatMap((t) => t.prerequisiteIds ?? [])
  const [links, changes, needed] = await Promise.all([
    linksFor(ctx, 'Task', ids),
    changeIdsFor(ctx, 'Task', ids),
    // Links to deleted tasks stay stored, and are hidden until the task is restored.
    wanted.length ? TaskModel.find({ workspaceId: ctx.workspaceId, _id: { $in: wanted }, deletedAt: null }).select('_id').lean() : [],
  ])
  const live = new Set(needed.map((t) => String(t._id)))
  return tasks.map((t) => ({
    ...clean({ ...t, createdAt: undefined, updatedAt: undefined, completedAt: undefined, order: undefined }),
    milestoneId: t.milestoneId ? String(t.milestoneId) : null,
    start: t.start ?? null,
    due: t.due ?? null,
    link: t.link ?? '',
    prerequisiteIds: (t.prerequisiteIds ?? []).map(String).filter((id) => live.has(id)),
    updates: [...(t.updates ?? [])].reverse().map((u) => ({ id: String(u._id), body: u.body, at: localIso(u.at, ctx.timeZone) })),
    requirementIds: idsOf(links, t._id, 'implements:Requirement'),
    changeIds: changes.get(String(t._id)) ?? [],
  }))
}

export async function shapeRequirements(ctx, reqs) {
  const ids = reqs.map((r) => r._id)
  const links = await linksFor(ctx, 'Requirement', ids)
  return reqs.map((r) => ({
    ...clean({ ...r, createdAt: undefined, updatedAt: undefined }),
    milestoneId: r.milestoneId ? String(r.milestoneId) : null,
    taskIds: idsOf(links, r._id, 'implements:Task'),
  }))
}

export async function shapeChanges(ctx, changes) {
  const ids = changes.map((c) => c._id)
  const links = await linksFor(ctx, 'Change', ids)
  return changes.map((c) => ({
    ...clean({ ...c, at: undefined, createdAt: undefined, updatedAt: undefined, action: undefined, fromVersion: undefined, toVersion: undefined }),
    at: localIso(c.at, ctx.timeZone),
    requirementIds: idsOf(links, c._id, 'affects:Requirement'),
    taskIds: idsOf(links, c._id, 'affects:Task'),
  }))
}
