import { useState } from 'react'
import Modal from './Modal'
import { api, ApiError } from '../../../lib/api'
import { navigate } from '../../../app/router'
import { act, data } from '../data/store'
import { DEMO_TODAY, addDays } from '../data/format'
import { LIMITS } from '../data/limits'

// The forms behind the actions that were "Preview only" in the demo. Each saves through the API, then the workspace
// snapshot is refreshed (store.act) and the dialog closes. Errors from the server are shown in the dialog.

function useForm(initial) {
  const [values, setValues] = useState(initial)
  const set = (key) => (event) => setValues((v) => ({ ...v, [key]: event.target.type === 'checkbox' ? event.target.checked : event.target.value }))
  return [values, set, setValues]
}

function Field({ label, children, hint }) {
  return <label className="field"><span>{label}</span>{children}{hint && <small className="muted">{hint}</small>}</label>
}

function Shell({ title, lede, onClose, onSubmit, children, submitLabel = 'Save', danger, busy, disabled, error }) {
  return (
    <form onSubmit={onSubmit} className="ws-form">
      <div className="ws-modal__head"><h2 className="ws-modal__title">{title}</h2>{lede && <p className="ws-modal__lede">{lede}</p>}</div>
      {children}
      {error && <p className="field-error" role="alert">{error}</p>}
      <div className="ws-modal__actions">
        {danger}
        <button className="button button--small button--secondary" type="button" onClick={onClose}>Cancel</button>
        <button className="button button--small button--primary" type="submit" disabled={busy || disabled}>{busy ? 'Saving…' : submitLabel}</button>
      </div>
    </form>
  )
}

/** Runs `save`, closes on success, and shows the server's message otherwise. */
function useSave(onClose) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (save, message) => {
    setBusy(true)
    setError('')
    try {
      const result = await save()
      await act(async () => {}, message)
      onClose(result)
    } catch (e) {
      setError(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')
    } finally { setBusy(false) }
  }
  return { busy, error, run }
}

const lines = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean)

function EditTask({ task, onClose }) {
  const d = data()
  const milestones = d.milestones.filter((m) => m.projectId === task.projectId)
  const reqs = d.requirements.filter((r) => r.projectId === task.projectId)
  const [v, set, setV] = useForm({ title: task.title, notes: task.notes || '', status: task.status, priority: task.priority, start: task.start || '', due: task.due || '', blocked: task.blocked, milestoneId: task.milestoneId || '', requirementIds: task.requirementIds, repeat: task.recurrence?.freq ?? '' })
  const { busy, error, run } = useSave(onClose)
  const toggleReq = (id) => setV((x) => ({ ...x, requirementIds: x.requirementIds.includes(id) ? x.requirementIds.filter((r) => r !== id) : [...x.requirementIds, id] }))
  const [confirm, setConfirm] = useState(false)
  return (
    <Shell title="Edit task" onClose={onClose} busy={busy} error={error}
      onSubmit={(e) => { e.preventDefault(); run(() => api.patch(`/tasks/${task.id}`, { title: v.title, notes: v.notes, status: v.status, priority: v.priority, start: v.start || null, due: v.due || null, blocked: v.blocked, milestoneId: v.milestoneId || null, requirementIds: v.requirementIds, recurrence: v.repeat ? { freq: v.repeat, interval: task.recurrence?.interval ?? 1 } : null }), 'Task saved') }}
      danger={<button type="button" className="button button--small button--quiet" onClick={() => (confirm ? run(() => api.delete(`/tasks/${task.id}`), 'Task deleted') : setConfirm(true))}>{confirm ? 'Really delete?' : 'Delete'}</button>}>
      <Field label="Title"><input value={v.title} onChange={set('title')} required maxLength={200} autoFocus /></Field>
      <Field label="Notes"><textarea value={v.notes} onChange={set('notes')} rows={4} maxLength={Math.max(LIMITS.taskNotes, task.notes?.length ?? 0)} /></Field>
      <div className="ws-form__row">
        <Field label="Status"><select value={v.status} onChange={set('status')}><option>To do</option><option>Doing</option><option>Done</option></select></Field>
        <Field label="Priority"><select value={v.priority} onChange={set('priority')}><option value="normal">Normal</option><option value="high">High</option></select></Field>
        <Field label="Start date"><input type="date" value={v.start} max={v.due || undefined} onChange={set('start')} /></Field>
        <Field label="Due date"><input type="date" value={v.due} min={v.start || undefined} onChange={set('due')} /></Field>
      </div>
      <Field label="Milestone"><select value={v.milestoneId} onChange={set('milestoneId')}><option value="">None</option>{milestones.map((m) => <option key={m.id} value={m.id}>{m.title}</option>)}</select></Field>
      <Field label="Repeat" hint="When you finish a repeating task, the next one is created for you."><select value={v.repeat} onChange={set('repeat')}><option value="">Does not repeat</option><option value="daily">Every day</option><option value="weekly">Every week</option><option value="monthly">Every month</option><option value="yearly">Every year</option></select></Field>
      <label className="field--check"><input type="checkbox" checked={v.blocked} onChange={set('blocked')} /> <span>Blocked</span></label>
      {reqs.length > 0 && <fieldset className="ws-form__group"><legend>Requirements this task works toward</legend>{reqs.map((r) => <label className="field--check" key={r.id}><input type="checkbox" checked={v.requirementIds.includes(r.id)} onChange={() => toggleReq(r.id)} /> <span>{r.key} {r.title}</span></label>)}</fieldset>}
    </Shell>
  )
}

function MilestoneForm({ milestone, project, onClose }) {
  const editing = Boolean(milestone)
  const [v, set] = useForm({ title: milestone?.title ?? '', description: milestone?.description ?? '', start: milestone?.start ?? DEMO_TODAY, due: milestone?.due ?? addDays(30), blocked: milestone?.blocked ?? false, phase: String(milestone?.phase ?? 0) })
  const { busy, error, run } = useSave(onClose)
  const [confirm, setConfirm] = useState(false)
  const phases = project.phases
  return (
    <Shell title={editing ? 'Edit milestone' : 'Add milestone'} lede={editing ? undefined : `A checkpoint in ${project.name}.`} onClose={onClose} busy={busy} error={error} submitLabel={editing ? 'Save' : 'Add milestone'}
      onSubmit={(e) => {
        e.preventDefault()
        const body = { title: v.title, description: v.description, start: v.start, due: v.due, phase: Number(v.phase) }
        run(() => (editing ? api.patch(`/milestones/${milestone.id}`, { ...body, blocked: v.blocked }) : api.post('/milestones', { ...body, projectId: project.id })), editing ? 'Milestone saved' : 'Milestone added')
      }}
      danger={editing && <button type="button" className="button button--small button--quiet" onClick={() => (confirm ? run(() => api.delete(`/milestones/${milestone.id}`), 'Milestone deleted. Its tasks are kept.') : setConfirm(true))}>{confirm ? 'Really delete?' : 'Delete'}</button>}>
      <Field label="Title"><input value={v.title} onChange={set('title')} required maxLength={160} autoFocus /></Field>
      <Field label="Description"><textarea value={v.description} onChange={set('description')} rows={3} /></Field>
      <div className="ws-form__row">
        <Field label="Starts"><input type="date" value={v.start} onChange={set('start')} required /></Field>
        <Field label="Due"><input type="date" value={v.due} onChange={set('due')} required /></Field>
        <Field label="Phase"><select value={v.phase} onChange={set('phase')}>{phases.map((p, i) => <option key={p} value={i}>{p}</option>)}</select></Field>
      </div>
      {editing && <label className="field--check"><input type="checkbox" checked={v.blocked} onChange={set('blocked')} /> <span>Blocked</span></label>}
    </Shell>
  )
}

function EditProject({ project, onClose }) {
  const [v, set] = useForm({ name: project.name, description: project.description || '', objective: project.objective || '', status: project.status, start: project.start, end: project.end, phaseIndex: String(project.phaseIndex), tags: project.tags.join(', ') })
  const { busy, error, run } = useSave(onClose)
  const [confirm, setConfirm] = useState(false)
  return (
    <Shell title="Edit project" onClose={onClose} busy={busy} error={error}
      onSubmit={(e) => { e.preventDefault(); run(() => api.patch(`/projects/${project.id}`, { name: v.name, description: v.description, objective: v.objective, status: v.status, start: v.start, end: v.end, phaseIndex: Number(v.phaseIndex), tags: v.tags.split(',').map((t) => t.trim()).filter(Boolean) }), 'Project saved') }}
      danger={<>
        <button type="button" className="button button--small button--quiet" onClick={() => run(() => api.patch(`/projects/${project.id}`, { archived: !project.archived }), project.archived ? 'Project unarchived' : 'Project archived')}>{project.archived ? 'Unarchive' : 'Archive'}</button>
        <button type="button" className="button button--small button--quiet" onClick={() => (confirm ? run(async () => { await api.delete(`/projects/${project.id}`); navigate('/projects') }, 'Project deleted') : setConfirm(true))}>{confirm ? 'Delete it and everything in it?' : 'Delete'}</button>
      </>}>
      <Field label="Name"><input value={v.name} onChange={set('name')} required maxLength={120} autoFocus /></Field>
      <Field label="Objective" hint="Why this project exists. Requirements and tasks trace back to it."><textarea value={v.objective} onChange={set('objective')} rows={2} maxLength={1000} /></Field>
      <Field label="Description"><textarea value={v.description} onChange={set('description')} rows={3} /></Field>
      <div className="ws-form__row">
        <Field label="Status"><select value={v.status} onChange={set('status')}><option>Planning</option><option>Active</option><option>On hold</option><option>Done</option></select></Field>
        <Field label="Starts"><input type="date" value={v.start} onChange={set('start')} /></Field>
        <Field label="Ends"><input type="date" value={v.end} onChange={set('end')} /></Field>
      </div>
      <div className="ws-form__row">
        <Field label="Current phase"><select value={v.phaseIndex} onChange={set('phaseIndex')}>{project.phases.map((p, i) => <option key={p} value={i}>{p}</option>)}</select></Field>
        <Field label="Tags" hint="Separate with commas."><input value={v.tags} onChange={set('tags')} /></Field>
      </div>
    </Shell>
  )
}

function AddRequirement({ project, onClose }) {
  const [v, set] = useForm({ title: '', type: 'Functional', description: '', acceptance: '' })
  const { busy, error, run } = useSave(onClose)
  return (
    <Shell title="Add requirement" lede={`What must be true when ${project.name} is done.`} onClose={onClose} busy={busy} error={error} submitLabel="Add requirement"
      onSubmit={(e) => { e.preventDefault(); run(() => api.post('/requirements', { projectId: project.id, title: v.title, type: v.type, description: v.description, acceptance: lines(v.acceptance).map((text) => ({ text })) }), 'Requirement added') }}>
      <Field label="Requirement"><input value={v.title} onChange={set('title')} required maxLength={200} autoFocus placeholder="e.g. Users can sign in with email" /></Field>
      <Field label="Type"><select value={v.type} onChange={set('type')}><option>Functional</option><option>Non-functional</option></select></Field>
      <Field label="Description"><textarea value={v.description} onChange={set('description')} rows={3} /></Field>
      <Field label="Acceptance criteria" hint="One per line. Each is a check you can tick off."><textarea value={v.acceptance} onChange={set('acceptance')} rows={4} /></Field>
    </Shell>
  )
}

function LinkWork({ requirement, onClose }) {
  const tasks = data().tasks.filter((t) => t.projectId === requirement.projectId)
  const [taskIds, setTaskIds] = useState(tasks.filter((t) => t.requirementIds.includes(requirement.id)).map((t) => t.id))
  const { busy, error, run } = useSave(onClose)
  const flip = (id) => setTaskIds((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]))
  return (
    <Shell title={`Link work to ${requirement.key}`} lede="Tick the tasks that carry this requirement." onClose={onClose} busy={busy} error={error}
      onSubmit={(e) => { e.preventDefault(); run(() => api.patch(`/requirements/${requirement.id}`, { taskIds }), 'Links saved') }}>
      <fieldset className="ws-form__group"><legend>Tasks</legend>{tasks.length ? tasks.map((t) => <label className="field--check" key={t.id}><input type="checkbox" checked={taskIds.includes(t.id)} onChange={() => flip(t.id)} /> <span>{t.title}</span></label>) : <p className="muted">No tasks in this project yet.</p>}</fieldset>
    </Shell>
  )
}

/** Opens one of the action forms. `action` is { label, record }. */
export default function ActionDialog({ action, onClose }) {
  const { label, record } = action ?? {}
  const close = () => onClose()
  const project = record?.phases ? record : record?.projectId ? data().projects.find((p) => p.id === record.projectId) : null
  let body = null
  if (label === 'Edit task') body = <EditTask task={record} onClose={close} />
  else if (label === 'Edit milestone') body = <MilestoneForm milestone={record} project={project} onClose={close} />
  else if (label === 'Add milestone') body = <MilestoneForm project={record} onClose={close} />
  else if (label === 'Edit project') body = <EditProject project={record} onClose={close} />
  else if (label === 'Add requirement') body = <AddRequirement project={record} onClose={close} />
  else if (label === 'Link work') body = <LinkWork requirement={record} onClose={close} />
  return <Modal open={Boolean(action)} onClose={close} label={label ?? ''} className="ws-modal--form">{body}</Modal>
}
