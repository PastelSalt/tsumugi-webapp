import { ChangeModel, LinkModel, MilestoneModel, NoteModel, ProjectModel, RequirementModel, TaskModel } from '../models.js'

// Checks that stored relationships still make sense (PLAN-B-12 section 8). Read-only unless `fix` is set,
// in which case dangling links are removed. Everything else is reported for a person to look at.
const MODELS = { Task: TaskModel, Requirement: RequirementModel, Change: ChangeModel }

export async function checkIntegrity({ fix = false } = {}) {
  const problems = []
  const note = (code, detail) => problems.push({ code, ...detail })
  const liveIds = async (Model, ids) => new Set((await Model.find({ _id: { $in: ids }, deletedAt: null }).select('_id').lean()).map((d) => String(d._id)))
  const alive = {}
  const exists = async (type, id) => {
    if (!alive[type]) alive[type] = new Map()
    const key = String(id)
    if (!alive[type].has(key)) alive[type].set(key, Boolean(await MODELS[type]?.exists({ _id: id, deletedAt: null })))
    return alive[type].get(key)
  }

  let fixed = 0
  const dangling = []
  const seen = new Set()
  // Links of the removed library ('satisfies', 'attached') are left to the migration script.
  for await (const link of LinkModel.find({ deletedAt: null, relation: { $in: ['implements', 'affects'] } }).lean()) {
    const sig = `${link.relation}|${link.a.type}:${link.a.id}|${link.b.type}:${link.b.id}`
    if (seen.has(sig)) { note('duplicate_link', { linkId: String(link._id) }); dangling.push(link._id); continue }
    seen.add(sig)
    const [a, b] = await Promise.all([exists(link.a.type, link.a.id), exists(link.b.type, link.b.id)])
    if (!a || !b) { note('dangling_link', { linkId: String(link._id), relation: link.relation }); dangling.push(link._id) }
  }
  if (fix && dangling.length) fixed += (await LinkModel.deleteMany({ _id: { $in: dangling } })).deletedCount

  const projects = new Set((await ProjectModel.find({ deletedAt: null }).select('_id').lean()).map((p) => String(p._id)))
  for (const [type, Model] of Object.entries({ task: TaskModel, milestone: MilestoneModel, requirement: RequirementModel, note: NoteModel })) {
    for await (const rec of Model.find({ deletedAt: null }).lean()) {
      if (rec.projectId && !projects.has(String(rec.projectId))) note('orphan_record', { type, id: String(rec._id) })
      if (rec.milestoneId && !(await liveIds(MilestoneModel, [rec.milestoneId])).size) note('missing_milestone', { type, id: String(rec._id) })
    }
  }

  // A prerequisite may be deleted (it is hidden until restored), but it must exist and belong to the same project.
  for await (const t of TaskModel.find({ 'prerequisiteIds.0': { $exists: true } }).select('projectId prerequisiteIds').lean()) {
    const found = await TaskModel.find({ _id: { $in: t.prerequisiteIds }, projectId: t.projectId }).select('_id').lean()
    const good = new Set(found.map((x) => String(x._id)))
    const bad = t.prerequisiteIds.filter((id) => !good.has(String(id)))
    if (!bad.length) continue
    note('dangling_prerequisite', { id: String(t._id), count: bad.length })
    if (fix) { await TaskModel.updateOne({ _id: t._id }, { $pull: { prerequisiteIds: { $in: bad } } }); fixed += bad.length }
  }

  const keys = new Map()
  for await (const r of RequirementModel.find({ deletedAt: null }).select('projectId key').lean()) {
    const k = `${r.projectId}:${r.key}`
    if (keys.has(k)) note('duplicate_requirement_key', { projectId: String(r.projectId), key: r.key })
    keys.set(k, true)
  }
  return { ok: problems.length === 0, fixed, problems }
}
