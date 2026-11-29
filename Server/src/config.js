import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

// How many proxies in front of the API may be believed about the caller's address (used by rate limits and the
// activity list). A number of hops, or Express's names. Locally only this computer is trusted.
const proxies = (value = '') => (/^\d+$/.test(value.trim()) ? Number(value) : value.trim() || 'loopback')

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 3001),
  // 127.0.0.1 keeps the API private to this computer. Set HOST=0.0.0.0 to let a phone or emulator on your network reach it.
  host: process.env.HOST || '127.0.0.1',
  trustProxy: proxies(process.env.TRUST_PROXY),
  mongoUri: process.env.MONGODB_URI || '',
  dataDir: path.resolve(root, process.env.DATA_DIR || '.data'),
  // Tsumugi no longer accepts uploads (PLAN-E-01). This folder only matters for files stored by earlier versions:
  // deleting an account removes that account's folder.
  legacyUploadDir: path.resolve(root, process.env.UPLOAD_DIR || 'uploads'),
  backupDir: path.resolve(root, process.env.BACKUP_DIR || 'backups'),
  clientOrigin: (process.env.CLIENT_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()),
  sessionDays: Number(process.env.SESSION_DAYS || 30),
  cookieName: 'tsumugi_sid',
  // Set SIGNUPS_OPEN=false to stop new accounts being created (existing accounts keep working).
  signupsOpen: String(process.env.SIGNUPS_OPEN ?? 'true').toLowerCase() !== 'false',
}

export const LIMITS = {
  title: 200, name: 120, description: 5000, notes: 5000, objective: 1000, tag: 30, tags: 20,
  subtasks: 50, criteria: 30, phases: 20, link: 2000,
  // Per account, so that hosting stays affordable (PLAN-E-01 section 6).
  projects: 100,
  tasks: 2000,
  noteBody: 50_000,
  noteCount: 500,
  noteBytes: 2 * 1024 * 1024,
  updates: 100,
  updateBody: 1000,
  prerequisites: 50,
  changes: 1000,
  historyLinks: 20, // related requirements (and tasks) one history entry remembers
  links: 10_000, // requirement-to-task links
  auditDays: 90,
  accountBytes: 10 * 1024 * 1024, // everything the person wrote, whatever kind of record holds it
}
