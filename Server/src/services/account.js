import fs from 'node:fs'
import path from 'node:path'
import mongoose from 'mongoose'
import { config } from '../config.js'
import { AppError } from '../errors.js'
import { verifyPassword } from '../lib/password.js'
import { AuditModel, ChangeModel, CounterModel, LinkModel, MilestoneModel, NoteModel, ProjectModel, RequirementModel, SessionModel, TaskModel, UserModel, WorkspaceModel } from '../models.js'
import { clean } from '../lib/serialize.js'
import { snapshot } from './insights.js'
import { listNotes, shapeNote } from './notes.js'
import { publicUser } from './auth.js'

/** Collections written by earlier versions, which stored uploaded files and documents. */
export const LEGACY_COLLECTIONS = ['files', 'docs', 'docversions']

/** Everything the person has stored, as one JSON document (data portability, PLAN-B-05 section 8.1). Secrets are never included. */
export async function exportData(ctx) {
  const snap = await snapshot(ctx)
  const notes = (await listNotes(ctx)).map((n) => shapeNote(ctx, n, { withBody: true }))
  const links = await LinkModel.find({ workspaceId: ctx.workspaceId, deletedAt: null }).lean()
  const user = await UserModel.findById(ctx.userId).lean()
  return {
    format: 'tsumugi-export-v2',
    exportedAt: new Date().toISOString(),
    account: publicUser(user),
    workspace: { id: String(ctx.workspaceId) },
    ...Object.fromEntries(['projects', 'milestones', 'tasks', 'requirements', 'changes'].map((k) => [k, snap[k]])),
    notes,
    links: clean(links),
  }
}

export async function listSessions(ctx) {
  const rows = await SessionModel.find({ userId: ctx.userId, expiresAt: { $gt: new Date() } }).sort({ lastSeenAt: -1 }).lean()
  return rows.map((s) => ({ id: String(s._id), current: String(s._id) === String(ctx.sessionId), createdAt: s.createdAt, lastSeenAt: s.lastSeenAt, device: (s.userAgent || 'Unknown device').slice(0, 80) }))
}

export const revokeSession = async (ctx, id) => {
  const res = await SessionModel.deleteOne({ _id: id, userId: ctx.userId })
  if (!res.deletedCount) throw new AppError(404, 'not_found', 'That session was not found.')
}

export const logoutEverywhere = (ctx, { keepCurrent = false } = {}) => SessionModel.deleteMany({ userId: ctx.userId, ...(keepCurrent ? { _id: { $ne: ctx.sessionId } } : {}) })

export async function getWorkspace(ctx) {
  const ws = await WorkspaceModel.findOne({ _id: ctx.workspaceId, ownerId: ctx.userId }).lean()
  return { id: String(ws._id), name: ws.name, type: ws.type }
}

export async function renameWorkspace(ctx, name) {
  const ws = await WorkspaceModel.findOneAndUpdate({ _id: ctx.workspaceId, ownerId: ctx.userId }, { name }, { returnDocument: 'after' }).lean()
  return { id: String(ws._id), name: ws.name, type: ws.type }
}

/** Permanently deletes the account and everything in it. Requires the password. */
export async function deleteAccount(ctx, password) {
  const user = await UserModel.findById(ctx.userId).select('+passwordHash')
  if (!user || !(await verifyPassword(password, user.passwordHash))) throw new AppError(401, 'auth.invalid_credentials', 'Your password is not correct.')
  const w = { workspaceId: ctx.workspaceId }
  const projectIds = (await ProjectModel.find(w).select('_id').lean()).map((p) => `req:${p._id}`)
  await CounterModel.deleteMany({ scope: { $in: projectIds } })
  await Promise.all([ProjectModel, MilestoneModel, TaskModel, RequirementModel, NoteModel, ChangeModel, LinkModel].map((M) => M.deleteMany(w)))
  // Anything an earlier version stored for this account goes too.
  await Promise.all(LEGACY_COLLECTIONS.map((name) => mongoose.connection.collection(name).deleteMany(w)))
  fs.rmSync(path.join(config.legacyUploadDir, String(ctx.workspaceId)), { recursive: true, force: true })
  await Promise.all([SessionModel.deleteMany({ userId: ctx.userId }), AuditModel.deleteMany({ userId: ctx.userId }), WorkspaceModel.deleteOne({ _id: ctx.workspaceId })])
  await UserModel.deleteOne({ _id: ctx.userId })
}
