import { useState } from 'react'
import { ArrowLeft, ExternalLink, Hourglass, Plus, X } from 'lucide-react'
import LinkedText from './LinkedText'
import { addUpdate, data, removeUpdate } from '../data/store'
import { get } from '../data/selectors'
import { pickable } from '../data/plan'
import { setLink, setPrerequisites } from '../data/actions'
import { LIMITS } from '../data/limits'
import { formatDate } from '../data/format'
import { STATUS } from '../data/status'

// The parts of a task panel that plan the work (PLAN-E-01 section 10): what it waits on, its link, and updates.

/** Tasks to finish first. Each chip opens that task; they inform and never block. */
export function WaitsOn({ task, onOpen, readOnly }) {
  const all = data().tasks
  const needed = (task.prerequisiteIds ?? []).map((id) => get('task', id)).filter(Boolean)
  const choices = pickable(task, all)
  if (!needed.length && (readOnly || !choices.length)) return null
  const full = (task.prerequisiteIds ?? []).length >= LIMITS.prerequisites
  return (
    <div>
      <h3>Waits on</h3>
      {needed.length > 0 && (
        <ul className="needs">{needed.map((other) => {
          const Icon = STATUS.work[other.status].icon
          return (
            <li key={other.id} className="needs__item" data-done={other.status === 'Done'}>
              <button type="button" className="needs__open" onClick={() => onOpen(other.id)}><Icon size={14} aria-hidden="true" /><span>{other.title}</span><span className="sr-only"> ({other.status})</span></button>
              {!readOnly && <button type="button" className="needs__remove" aria-label={`Stop waiting on ${other.title}`} onClick={() => setPrerequisites(task, task.prerequisiteIds.filter((id) => id !== other.id))}><X size={14} aria-hidden="true" /></button>}
            </li>
          )
        })}</ul>
      )}
      {!readOnly && choices.length > 0 && !full && (
        <label className="note-field"><span className="sr-only">Add a task to wait on</span>
          <select value="" onChange={(e) => e.target.value && setPrerequisites(task, [...(task.prerequisiteIds ?? []), e.target.value])}>
            <option value="">Add a task to wait on…</option>
            {choices.map((t) => <option key={t.id} value={t.id}>{t.title}{t.status === 'Done' ? ' (done)' : ''}</option>)}
          </select>
        </label>
      )}
    </div>
  )
}

export function BackTo({ id, onBack }) {
  const task = id ? get('task', id) : null
  return task ? <button type="button" className="ws-link-button needs__back" onClick={onBack}><ArrowLeft size={14} aria-hidden="true" /> Back to {task.title}</button> : null
}

export function TaskLink({ task, readOnly }) {
  const [draft, setDraft] = useState(null) // null while not editing
  const save = (event) => {
    event.preventDefault()
    if (setLink(task, draft)) setDraft(null)
  }
  if (draft !== null) {
    return (
      <form className="task-link" onSubmit={save}>
        <label className="note-field"><span>Link</span><input type="url" value={draft} autoFocus placeholder="https://" maxLength={2000} onChange={(e) => setDraft(e.target.value)} /></label>
        <button className="button button--small button--primary" type="submit">Save link</button>
        <button className="button button--small button--quiet" type="button" onClick={() => setDraft(null)}>Cancel</button>
      </form>
    )
  }
  if (!task.link && readOnly) return null
  return (
    <div className="task-link">
      {task.link && <a className="task-link__open" href={task.link} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true" /><span>{task.link}</span></a>}
      {!readOnly && <button type="button" className="ws-link-button" onClick={() => setDraft(task.link ?? '')}>{task.link ? 'Change link' : <><Plus size={14} aria-hidden="true" /> Add a link</>}</button>}
    </div>
  )
}

/** Short dated notes on progress, newest first. */
export function Updates({ task, readOnly }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const updates = task.updates ?? []
  if (!updates.length && readOnly) return null
  const submit = async (event) => {
    event.preventDefault()
    const body = text.trim()
    if (!body) return
    setBusy(true)
    if (await addUpdate(task, body)) setText('')
    setBusy(false)
  }
  return (
    <div>
      <h3>Updates</h3>
      {!readOnly && updates.length < LIMITS.updates && (
        <form className="updates__form" onSubmit={submit}>
          <label className="sr-only" htmlFor={`update-${task.id}`}>Add an update</label>
          <textarea id={`update-${task.id}`} rows={2} value={text} maxLength={LIMITS.updateBody} placeholder="What happened?" onChange={(e) => setText(e.target.value)} />
          <button className="button button--small button--secondary" type="submit" disabled={busy || !text.trim()}>{busy ? 'Adding…' : 'Add update'}</button>
        </form>
      )}
      {updates.length > 0 && (
        <ul className="updates">{updates.map((u) => (
          <li key={u.id}>
            <div><LinkedText text={u.body} /><time dateTime={u.at} className="muted">{formatDate(u.at)}, {u.at.slice(11, 16)}</time></div>
            {!readOnly && <button type="button" className="needs__remove" aria-label={`Remove the update from ${formatDate(u.at)}`} onClick={() => removeUpdate(task, u.id)}><X size={14} aria-hidden="true" /></button>}
          </li>
        ))}</ul>
      )}
    </div>
  )
}

export function WaitingFlag({ count }) {
  return count > 0 ? <span className="meta-flag"><Hourglass size={12} aria-hidden="true" />Waiting on {count}</span> : null
}
