import { LIMITS } from '../config.js'
import { notFound, unprocessable } from '../errors.js'
import { MilestoneModel, ProjectModel, TaskModel } from '../models.js'
import { named, recordChange } from './changes.js'
import { loadOne, loadProject, scope } from './common.js'
import { coverage, milestoneProgress, milestoneState, projectHealth, projectProgress, snapshot } from './insights.js'
import { replaceLinks } from './links.js'
import { deleteTask, updateTask } from './tasks.js'

/* ---------- project reads ---------- */
export async function projectBySlug(ctx, slug) {
  const p = await ProjectModel.findOne(scope(ctx, { slug })).lean()
  if (!p) throw notFound('That project')
  return p
}

export const recentProjects = (ctx, limit = 4) => ProjectModel.find(scope(ctx, { archivedAt: null })).sort({ lastOpenedAt: -1 }).limit(limit).lean()

/** Progress, health, counts, next milestone, and coverage for one project (PLAN-B-06 section 8). */
export async function projectSummary(ctx, projectId) {
  await loadProject(ctx, projectId)
  const s = await snapshot(ctx)
  const tasks = s.tasks.filter((t) => t.projectId === projectId)
  const reqs = s.requirements.filter((r) => r.projectId === projectId)
  const notes = s.notes.filter((n) => n.projectId === projectId)
  const miles = s.milestones.filter((m) => m.projectId === projectId)
  const next = miles.filter((m) => !m.done).sort((a, b) => a.due.localeCompare(b.due))[0] ?? null
  return {
    today: s.today,
    progress: projectProgress(s.tasks, projectId),
    health: projectHealth(s.tasks, projectId, s.today),
    counts: { tasks: tasks.length, milestones: miles.length, requirements: reqs.length, notes: notes.length, changes: s.changes.filter((c) => c.projectId === projectId).length },
    nextMilestone: next,
    coverage: coverage(reqs, tasks),
  }
}

/** Coverage plus the requirements that have a gap, and which gap (PLAN-B-12 section 7). */
export async function projectCoverage(ctx, projectId) {
  await loadProject(ctx, projectId)
  const s = await snapshot(ctx)
  const tasks = s.tasks.filter((t) => t.projectId === projectId)
  const reqs = s.requirements.filter((r) => r.projectId === projectId)
  const gaps = reqs
    .filter((r) => !tasks.some((t) => t.requirementIds.includes(r.id)))
    .map((r) => ({ code: 'requirement_has_no_task', requirementId: r.id, key: r.key, title: r.title }))
  const project = s.projects.find((p) => p.id === projectId)
  if (!project?.objective) gaps.push({ code: 'project_has_no_objective' })
  for (const m of s.milestones.filter((x) => x.projectId === projectId && !tasks.some((t) => t.milestoneId === x.id))) gaps.push({ code: 'milestone_has_no_tasks', milestoneId: m.id, title: m.title })
  return { coverage: coverage(reqs, tasks), gaps }
}

/** Milestones with derived state and progress, plus the project's date window, in one call (PLAN-B-07 section 5). */
export async function projectTimeline(ctx, projectId) {
  const project = await loadProject(ctx, projectId)
  const s = await snapshot(ctx)
  const miles = s.milestones.filter((m) => m.projectId === projectId).sort((a, b) => a.start.localeCompare(b.start))
  const tasks = s.tasks.filter((t) => t.projectId === projectId)
  const dates = [project.start, project.end, ...miles.flatMap((m) => [m.start, m.due])].filter(Boolean).sort()
  return {
    today: s.today,
    window: { start: dates[0] ?? null, end: dates[dates.length - 1] ?? null },
    phases: project.phases.map((name, index) => ({ index, name })),
    milestones: miles.map((m) => ({ ...m, state: milestoneState(m, s.today), progress: milestoneProgress(tasks, m.id) })),
  }
}

/* ---------- tasks: bulk and move ---------- */
/** Every id must exist in this workspace before anything changes, so a bad id changes nothing. */
export async function bulkTasks(ctx, { ids, action, value }) {
  const found = await TaskModel.find(scope(ctx, { _id: { $in: ids } })).select('_id').lean()
  if (found.length !== new Set(ids).size) throw notFound('One of those tasks')
  const results = []
  for (const id of new Set(ids)) {
    if (action === 'delete') await deleteTask(ctx, id)
    else await updateTask(ctx, id, action === 'complete' ? { status: 'Done' } : { [action]: value })
    results.push({ id, ok: true })
  }
  return results
}

/** Moves a task to another project. Its milestone, requirement links, and prerequisites stay behind. */
export async function moveTask(ctx, id, { projectId, milestoneId }) {
  const task = await loadOne(ctx, TaskModel, id, 'That task')
  await loadProject(ctx, task.projectId, { write: true })
  const target = await loadProject(ctx, projectId, { write: true })
  if (String(target._id) === String(task.projectId)) throw unprocessable('task.same_project', 'The task is already in that project.')
  const milestone = milestoneId ? await MilestoneModel.findOne(scope(ctx, { _id: milestoneId, projectId })).lean() : null
  if (milestoneId && !milestone) throw notFound('That milestone')
  await replaceLinks(ctx, { projectId: task.projectId, relation: 'implements', type: 'Task', id: task._id, otherType: 'Requirement', otherIds: [] })
  await TaskModel.updateMany({ workspaceId: ctx.workspaceId, prerequisiteIds: task._id }, { $pull: { prerequisiteIds: task._id } })
  const moved = await TaskModel.findOneAndUpdate(scope(ctx, { _id: id }), { projectId, milestoneId: milestone?._id ?? null, prerequisiteIds: [] }, { returnDocument: 'after' }).lean()
  await recordChange(ctx, { projectId: task.projectId, recordType: 'Task', recordId: task._id, action: 'moved', summary: `Moved ${named(task.title)} to ${named(target.name)}` })
  await recordChange(ctx, { projectId, recordType: 'Task', recordId: task._id, action: 'moved', summary: `Moved ${named(task.title)} here from another project`, taskIds: [task._id] })
  return moved
}

/* ---------- traceability (PLAN-B-12 section 6) ---------- */
/** "Why it exists" (what is above a record) and "What it becomes" (what follows from it), with gaps. */
export async function trace(ctx, type, id) {
  const s = await snapshot(ctx)
  const project = (pid) => { const p = s.projects.find((x) => x.id === pid); return p && { type: 'Project', id: p.id, title: p.name, objective: p.objective } }
  const node = (t, r) => r && { type: t, id: r.id, title: r.title, ...(r.key ? { key: r.key } : {}), ...(r.status ? { status: r.status } : {}) }
  const why = []
  const becomes = []
  const gaps = []
  if (type === 'task') {
    const t = s.tasks.find((x) => x.id === id)
    if (!t) throw notFound('That task')
    t.requirementIds.forEach((rid) => why.push(node('Requirement', s.requirements.find((r) => r.id === rid))))
    const m = s.milestones.find((x) => x.id === t.milestoneId)
    if (m) why.push(node('Milestone', m))
    why.push(project(t.projectId))
    t.changeIds.forEach((cid) => becomes.push({ type: 'Change', id: cid, title: s.changes.find((c) => c.id === cid)?.summary }))
    if (!t.requirementIds.length && t.status !== 'Done') gaps.push({ code: 'task_has_no_requirement' })
  } else if (type === 'requirement') {
    const r = s.requirements.find((x) => x.id === id)
    if (!r) throw notFound('That requirement')
    const m = s.milestones.find((x) => x.id === r.milestoneId)
    if (m) why.push(node('Milestone', m))
    why.push(project(r.projectId))
    s.tasks.filter((t) => t.requirementIds.includes(r.id)).forEach((t) => becomes.push(node('Task', t)))
    s.changes.filter((c) => c.requirementIds.includes(r.id)).forEach((c) => becomes.push({ type: 'Change', id: c.id, title: c.summary }))
    if (!s.tasks.some((t) => t.requirementIds.includes(r.id))) gaps.push({ code: 'requirement_has_no_task' })
  } else if (type === 'milestone') {
    const m = s.milestones.find((x) => x.id === id)
    if (!m) throw notFound('That milestone')
    why.push(project(m.projectId))
    s.requirements.filter((r) => r.milestoneId === m.id).forEach((r) => becomes.push(node('Requirement', r)))
    s.tasks.filter((t) => t.milestoneId === m.id).forEach((t) => becomes.push(node('Task', t)))
    if (!s.tasks.some((t) => t.milestoneId === m.id)) gaps.push({ code: 'milestone_has_no_tasks' })
  } else throw notFound('That kind of record')
  return { root: { type, id }, why: why.filter(Boolean), becomes: becomes.filter(Boolean), gaps }
}

/* ---------- task list export (CSV) ---------- */
// A spreadsheet treats a cell starting with one of these as a formula, so it is quoted with a leading apostrophe.
const cell = (value) => {
  const text = String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export async function tasksCsv(ctx, projectId) {
  const project = await loadProject(ctx, projectId)
  const s = await snapshot(ctx)
  const tasks = s.tasks.filter((t) => t.projectId === projectId)
  const milestone = new Map(s.milestones.map((m) => [m.id, m.title]))
  const title = new Map(tasks.map((t) => [t.id, t.title]))
  const rows = [
    ['Title', 'Status', 'Priority', 'Blocked', 'Start', 'Due', 'Milestone', 'Waits on', 'Link', 'Notes'],
    ...tasks.map((t) => [t.title, t.status, t.priority, t.blocked ? 'Yes' : 'No', t.start, t.due, milestone.get(t.milestoneId), t.prerequisiteIds.map((id) => title.get(id)).filter(Boolean).join('; '), t.link, t.notes]),
  ]
  // The byte order mark lets spreadsheet apps read the file as UTF-8.
  return { name: `${project.slug}-tasks.csv`, content: `\ufeff${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n` }
}

/* ---------- calendar export (iCalendar) ---------- */
const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')
const ymd = (d) => d.replace(/-/g, '')
export async function calendarFile(ctx) {
  const s = await snapshot(ctx)
  const live = new Set(s.projects.filter((p) => !p.archived).map((p) => p.id))
  const name = (pid) => s.projects.find((p) => p.id === pid)?.name ?? ''
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '')
  const event = (uid, date, summary, desc) => ['BEGIN:VEVENT', `UID:${uid}@tsumugi.local`, `DTSTAMP:${stamp}`, `DTSTART;VALUE=DATE:${ymd(date)}`, `SUMMARY:${esc(summary)}`, `DESCRIPTION:${esc(desc)}`, 'END:VEVENT']
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Moeko Works//Tsumugi//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Tsumugi']
  for (const t of s.tasks) if (live.has(t.projectId) && t.due && t.status !== 'Done') lines.push(...event(`task-${t.id}`, t.due, t.title, `Task in ${name(t.projectId)}`))
  for (const m of s.milestones) if (live.has(m.projectId) && !m.done) lines.push(...event(`milestone-${m.id}`, m.due, `Milestone: ${m.title}`, `Milestone in ${name(m.projectId)}`))
  lines.push('END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

/* ---------- definitions the UI and the guide can show ---------- */
export const metricDefinitions = [
  { id: 'open_task', name: 'Open task', rule: 'A task whose status is not Done.' },
  { id: 'overdue_task', name: 'Overdue task', rule: 'An open task whose due date is before today (today is the day in your time zone).' },
  { id: 'due_today', name: 'Due today', rule: 'An open task due today.' },
  { id: 'project_progress', name: 'Project progress', rule: 'Done tasks divided by all tasks in the project, rounded to a whole percent. Shown as "no tasks yet" when there are none.' },
  { id: 'milestone_state', name: 'Milestone state', rule: 'Done if marked done; otherwise Overdue if its due date has passed; otherwise Doing if it has started; otherwise Upcoming.' },
  { id: 'project_health', name: 'Project health', rule: 'At risk if any open task of the project is overdue; otherwise On track.' },
  { id: 'coverage', name: 'Requirement coverage', rule: 'Complete means Met and verified. A gap is a requirement with no linked task.' },
]

export const vocab = {
  projectStatus: ['Planning', 'Active', 'On hold', 'Done'],
  workStatus: ['To do', 'Doing', 'Done'],
  priority: ['normal', 'high'],
  requirementType: ['Functional', 'Non-functional'],
  requirementStatus: ['Open', 'Met'],
  repeat: ['daily', 'weekly', 'monthly', 'yearly'],
  limits: { title: LIMITS.title, notes: LIMITS.notes, noteCharacters: LIMITS.noteBody, noteCount: LIMITS.noteCount, noteBytes: LIMITS.noteBytes, projects: LIMITS.projects, tasks: LIMITS.tasks, updates: LIMITS.updates, prerequisites: LIMITS.prerequisites },
}

