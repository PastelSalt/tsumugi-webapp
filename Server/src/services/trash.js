import { LIMITS } from '../config.js'
import { conflict, notFound } from '../errors.js'
import { localIso } from '../lib/dates.js'
import { AuditModel, ChangeModel, LinkModel, MilestoneModel, NoteModel, ProjectModel, RequirementModel, TaskModel } from '../models.js'
import { restoreLinks } from './links.js'
import { restoreProject } from './projects.js'

// "Recently deleted" (PLAN-B-03 section 7): everything deleted in the last 30 days can be restored; older records are purged.
export const RETENTION_DAYS = 30

const TYPES = {
  task: { Model: TaskModel, label: 'Task', title: (r) => r.title },
  milestone: { Model: MilestoneModel, label: 'Milestone', title: (r) => r.title },
  requirement: { Model: RequirementModel, label: 'Requirement', title: (r) => `${r.key} ${r.title}` },
  note: { Model: NoteModel, label: 'Note', title: (r) => r.title },
}

export async function listTrash(ctx) {
  const since = new Date(Date.now() - RETENTION_DAYS * 86_400_000)
  const where = { workspaceId: ctx.workspaceId, deletedAt: { $gte: since } }
  const projects = await ProjectModel.find({ workspaceId: ctx.workspaceId }).select('name deletedAt').lean()
  const byId = new Map(projects.map((p) => [String(p._id), p]))
  const out = projects.filter((p) => p.deletedAt && p.deletedAt >= since).map((p) => ({ type: 'project', recordType: 'Project', id: String(p._id), title: p.name, projectId: String(p._id), projectName: p.name, deletedAt: localIso(p.deletedAt, ctx.timeZone) }))
  for (const [type, def] of Object.entries(TYPES)) {
    const rows = await def.Model.find(where).lean()
    for (const r of rows) {
      const project = r.projectId ? byId.get(String(r.projectId)) : null
      if (r.projectId && (!project || project.deletedAt)) continue // children of a deleted project come back with the project
      out.push({ type, recordType: def.label, id: String(r._id), title: def.title(r), projectId: project ? String(r.projectId) : null, projectName: project?.name ?? 'No project', deletedAt: localIso(r.deletedAt, ctx.timeZone) })
    }
  }
  return out.sort((a, b) => b.deletedAt.localeCompare(a.deletedAt))
}

/** Restores one deleted record (with the links that were removed with it). Its project must be live and not archived. */
export async function restoreRecord(ctx, type, id) {
  if (type === 'project') return { type, record: await restoreProject(ctx, id) }
  const def = TYPES[type]
  if (!def) throw notFound('That kind of record')
  const rec = await def.Model.findOne({ workspaceId: ctx.workspaceId, _id: id, deletedAt: { $ne: null } }).lean()
  if (!rec) throw notFound('That deleted record')
  if (rec.projectId) { // a note may stand outside any project
    const project = await ProjectModel.findOne({ workspaceId: ctx.workspaceId, _id: rec.projectId }).lean()
    if (!project || project.deletedAt) throw conflict('project.deleted', 'Restore the project first.')
    if (project.archivedAt) throw conflict('project.archived', 'This project is archived. Unarchive it to restore this.')
  }
  await def.Model.updateOne({ _id: id }, { deletedAt: null, deletedBatchId: null })
  if (rec.deletedBatchId) await restoreLinks(ctx, rec.deletedBatchId)
  return { type, record: await def.Model.findById(id).lean() }
}

/** Hard-removes records deleted more than `days` ago with their links and history, and old activity records. */
export async function purgeOld(days = RETENTION_DAYS) {
  const cutoff = new Date(Date.now() - days * 86_400_000)
  const counts = {}
  const oldProjects = await ProjectModel.find({ deletedAt: { $lt: cutoff } }).lean()
  const ids = oldProjects.map((p) => p._id)
  if (ids.length) {
    await Promise.all([TaskModel, MilestoneModel, RequirementModel, NoteModel, ChangeModel, LinkModel].map((M) => M.deleteMany({ projectId: { $in: ids } })))
    await ProjectModel.deleteMany({ _id: { $in: ids } })
  }
  counts.projects = ids.length
  for (const [type, def] of Object.entries(TYPES)) {
    const rows = await def.Model.find({ deletedAt: { $lt: cutoff } }).select('_id').lean()
    if (!rows.length) { counts[type] = 0; continue }
    const gone = rows.map((r) => r._id)
    // A task that is gone for good can no longer be waited on.
    if (type === 'task') await TaskModel.updateMany({ prerequisiteIds: { $in: gone } }, { $pull: { prerequisiteIds: { $in: gone } } })
    await def.Model.deleteMany({ _id: { $in: gone } })
    counts[type] = rows.length
  }
  counts.links = (await LinkModel.deleteMany({ deletedAt: { $lt: cutoff } })).deletedCount
  counts.activity = (await AuditModel.deleteMany({ at: { $lt: new Date(Date.now() - LIMITS.auditDays * 86_400_000) } })).deletedCount
  return counts
}
