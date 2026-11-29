// Loads the demo workspace (the same sample data the frontend demo uses) into the local database for a demo account.
//   npm run seed            -> creates demo@tsumugi.local (password: demo-password-1) with sample projects
// Safe to run again: it replaces that account's workspace content.
import mongoose from 'mongoose'
import * as fx from '../../client/src/pages/workspace/data/fixtures.js'
import { connect, disconnect } from '../src/db.js'
import { Models } from '../src/models.js'
import { LEGACY_COLLECTIONS } from '../src/services/account.js'
import { register } from '../src/services/auth.js'
import { replaceLinks } from '../src/services/links.js'

const EMAIL = 'demo@tsumugi.local'
const PASSWORD = 'demo-password-1'
const { User, Workspace, Project, Milestone, Task, Requirement, Note, Change, Link, Counter, Session } = Models
const oid = () => new mongoose.Types.ObjectId()
const at = (s) => new Date(s.length === 10 ? `${s}T09:00:00Z` : `${s}Z`)

await connect()
const existing = await User.findOne({ email: EMAIL })
if (existing) {
  const w = { workspaceId: existing.workspaceId }
  await Promise.all([Project, Milestone, Task, Requirement, Note, Change, Link].map((M) => M.deleteMany(w)))
  await Promise.all(LEGACY_COLLECTIONS.map((name) => mongoose.connection.collection(name).deleteMany(w)))
  await Session.deleteMany({ userId: existing._id })
  await Workspace.deleteOne({ _id: existing.workspaceId })
  await User.deleteOne({ _id: existing._id })
}
const { user } = await register({ email: EMAIL, password: PASSWORD, displayName: 'Demo user', timeZone: 'UTC' }, 'seed')
const ctx = { workspaceId: user.workspaceId, userId: user._id, timeZone: 'UTC' }
const base = { workspaceId: ctx.workspaceId }

const pid = new Map(fx.projects.map((p) => [p.id, oid()]))
const mid = new Map(fx.milestones.map((m) => [m.id, oid()]))
const tid = new Map(fx.tasks.map((t) => [t.id, oid()]))
const rid = new Map(fx.requirements.map((r) => [r.id, oid()]))
const idOf = { Project: pid, Milestone: mid, Task: tid, Requirement: rid }

await Project.insertMany(fx.projects.map((p) => ({
  ...base, _id: pid.get(p.id), name: p.name, slug: p.id, category: p.category, kind: p.kind, status: p.status, tone: p.tone, tags: p.tags,
  description: p.description, objective: p.objective, start: p.start, end: p.end, phases: p.phases, phaseIndex: p.phaseIndex,
  lastOpenedAt: at(p.lastOpenedAt.slice(0, 19)), archivedAt: p.archived ? at(p.archivedAt) : null, createdAt: at(p.start), updatedAt: at(p.updatedAt),
})))
await Milestone.insertMany(fx.milestones.map((m) => ({
  ...base, _id: mid.get(m.id), projectId: pid.get(m.projectId), title: m.title, description: m.description, start: m.start, due: m.due, phase: m.phase ?? 0, done: Boolean(m.done), blocked: Boolean(m.blocked),
  afterId: m.afterId ? mid.get(m.afterId) : null,
})))
await Task.insertMany(fx.tasks.map((t, i) => ({
  ...base, _id: tid.get(t.id), projectId: pid.get(t.projectId), milestoneId: t.milestoneId ? mid.get(t.milestoneId) : null, title: t.title, notes: t.notes, status: t.status, priority: t.priority,
  start: t.start, due: t.due, blocked: t.blocked, subtasks: t.subtasks, order: i, link: t.link,
  prerequisiteIds: t.prerequisiteIds.map((id) => tid.get(id)),
  updates: [...t.updates].reverse().map((u) => ({ body: u.body, at: at(u.at) })), // stored oldest first
  ...(t.status === 'Done' ? { completedAt: at(t.due ?? fx.projects[0].start) } : {}),
})))
const perProject = new Map()
await Requirement.insertMany(fx.requirements.map((r) => {
  perProject.set(r.projectId, (perProject.get(r.projectId) ?? 0) + 1)
  return { ...base, _id: rid.get(r.id), projectId: pid.get(r.projectId), key: r.id, title: r.title, type: r.type, status: r.status, verified: r.verified, milestoneId: r.milestoneId ? mid.get(r.milestoneId) : null, description: r.description, acceptance: r.acceptance }
}))
await Counter.insertMany([...perProject].map(([p, n]) => ({ scope: `req:${pid.get(p)}`, seq: n })))

// timestamps: false keeps the sample's own dates.
await Note.insertMany(fx.notes.map((n) => ({
  ...base, projectId: n.projectId ? pid.get(n.projectId) : null, title: n.title, body: n.body, bytes: Buffer.byteLength(n.title) + Buffer.byteLength(n.body),
  tags: n.tags, pinned: n.pinned, createdAt: at(n.createdAt), updatedAt: at(n.editedAt),
})), { timestamps: false })

// Links (many-to-many) through the same service the API uses, so the rules are exercised.
for (const t of fx.tasks) {
  if (t.requirementIds.length) await replaceLinks(ctx, { projectId: pid.get(t.projectId), relation: 'implements', type: 'Task', id: tid.get(t.id), otherType: 'Requirement', otherIds: t.requirementIds.map((r) => rid.get(r)) })
}

// History: changes keep their recorded time, summary, and links.
for (const c of fx.changes) {
  const changeId = oid()
  await Change.create({ ...base, _id: changeId, projectId: pid.get(c.projectId), at: at(c.at), summary: c.summary, recordType: c.recordType, recordId: idOf[c.recordType].get(c.recordId), reviewed: c.reviewed })
  const rows = [...c.requirementIds.map((r) => ({ type: 'Requirement', id: rid.get(r) })), ...c.taskIds.map((t) => ({ type: 'Task', id: tid.get(t) }))]
  if (rows.length) await Link.insertMany(rows.map((b) => ({ workspaceId: ctx.workspaceId, projectId: pid.get(c.projectId), relation: 'affects', a: { type: 'Change', id: changeId }, b })))
}

console.log(`Seeded ${fx.projects.length} projects, ${fx.tasks.length} tasks, ${fx.requirements.length} requirements, ${fx.notes.length} notes, ${fx.changes.length} changes.`)
console.log(`Log in with ${EMAIL} / ${PASSWORD}`)
await disconnect()
