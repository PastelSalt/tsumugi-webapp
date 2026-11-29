import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, Download, Pin, PinOff, Trash2 } from 'lucide-react'
import { api, ApiError } from '../../../lib/api'
import { renderBlocks } from '../../../lib/markdown'
import { createAutosave } from '../data/autosave'
import { deleteNote, editDemoNote, handle, isLive, putLiveNote } from '../data/store'
import { activeProjects, get } from '../data/selectors'
import { LIMITS } from '../data/limits'
import { Skeleton } from './states'

const LABELS = { saved: 'Saved', dirty: 'Not saved yet', saving: 'Saving…', failed: 'Not saved', conflict: 'Changed elsewhere' }

/** Loads a note's text, then shows the editor. In the demo the text is already here. */
export default function NoteEditor({ id, onClose, onDeleted }) {
  const [loaded, setLoaded] = useState(() => (isLive() ? null : get('note', id)))
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    if (!isLive()) return undefined
    let current = true
    api.get(`/notes/${id}`)
      .then((note) => { if (current) { setError(''); setLoaded(note) } })
      .catch((e) => { if (!current) return; if (e instanceof ApiError && e.status === 401) handle(e); else setError(e.status === 404 ? 'That note is no longer here.' : e.message) })
    return () => { current = false }
  }, [id, attempt])

  if (error) {
    return (
      <div className="note-editor note-editor--message" role="alert">
        <p>{error}</p>
        <div className="ws-form__row">
          <button className="button button--small button--secondary" type="button" onClick={() => setAttempt((a) => a + 1)}>Try again</button>
          <button className="button button--small button--quiet" type="button" onClick={onClose}>Back to notes</button>
        </div>
      </div>
    )
  }
  if (!loaded) return <div className="note-editor"><Skeleton rows={4} /></div>
  return <Editor note={loaded} onClose={onClose} onDeleted={onDeleted} />
}

function Editor({ note, onClose, onDeleted }) {
  const [title, setTitle] = useState(note.title === 'Untitled note' ? '' : note.title)
  const [body, setBody] = useState(note.body)
  const [mode, setMode] = useState('write')
  const [state, setState] = useState('saved')
  const [problem, setProblem] = useState('')
  // The list entry holds the parts changed outside the text: project, pin, and tags.
  const entry = get('note', note.id) ?? note
  const project = entry.projectId ? get('project', entry.projectId) : null
  const readOnly = Boolean(project?.archived)
  const titleRef = useRef(null)
  const deleted = useRef(false)

  const saver = useMemo(() => createAutosave({
    initial: { title: note.title, body: note.body, revision: note.revision },
    save: async (draft, revision) => {
      if (!isLive()) { editDemoNote(note.id, draft); return { revision: revision + 1 } }
      try {
        const saved = await api.patch(`/notes/${note.id}`, { ...draft, baseRevision: revision })
        putLiveNote(saved)
        return saved
      } catch (error) {
        if (error instanceof ApiError && error.status === 412) throw Object.assign(error, { current: error.details.current })
        if (error instanceof ApiError && error.status === 401) handle(error)
        throw error
      }
    },
    report: (next, detail) => { setState(next); setProblem(next === 'failed' ? detail?.message ?? 'Something went wrong.' : '') },
  }), [note.id]) // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving the note saves it; leaving the page with unsaved text asks first.
  useEffect(() => {
    const warn = (event) => { if (saver.dirty()) { event.preventDefault(); event.returnValue = '' } }
    window.addEventListener('beforeunload', warn)
    return () => {
      window.removeEventListener('beforeunload', warn)
      if (!deleted.current) saver.flush()
    }
  }, [saver])

  useEffect(() => { if (note.title === 'Untitled note' && !note.body) titleRef.current?.focus() }, [note])

  const changeTitle = (value) => { setTitle(value); saver.change({ title: value.trim() || 'Untitled note' }) }
  const changeBody = (value) => { setBody(value); saver.change({ body: value }) }
  const takeTheirs = () => {
    const theirs = saver.useTheirs()
    if (theirs) { setTitle(theirs.title); setBody(theirs.body) }
  }

  /** Project, pin, and tags save at once; they do not touch the text. */
  const setMeta = async (patch) => {
    if (!isLive()) { editDemoNote(note.id, patch); return }
    try { putLiveNote(await api.patch(`/notes/${note.id}`, patch)) } catch (error) { handle(error) }
  }
  const saveTags = (value) => {
    const tags = [...new Set(value.split(',').map((t) => t.trim().toLowerCase().slice(0, 30)).filter(Boolean))].slice(0, 20)
    if (tags.join() !== entry.tags.join()) setMeta({ tags })
  }
  const remove = async () => {
    saver.cancel()
    await saver.flush()
    deleted.current = true
    if (await deleteNote({ id: note.id, title: title || 'Untitled note' })) onDeleted()
    else deleted.current = false
  }
  const download = () => {
    const name = title.trim() || 'Untitled note'
    const text = /^#\s/.test(body) ? body : `# ${name}\n\n${body}`
    const url = URL.createObjectURL(new Blob([text], { type: 'text/markdown' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: `${name.replace(/[\\/:*?"<>|]+/g, '_')}.md` })
    a.click()
    URL.revokeObjectURL(url)
  }

  const projects = activeProjects()

  return (
    <article className="note-editor" aria-label={title || 'Untitled note'}>
      <div className="note-editor__bar">
        <button className="ws-link-button note-editor__back" type="button" onClick={onClose}><ArrowLeft size={16} aria-hidden="true" /> Notes</button>
        <span className={`note-status note-status--${state}`} role="status">{readOnly ? 'Read only' : LABELS[state]}{!isLive() && state === 'saved' && !readOnly ? ' for this visit' : ''}</span>
        <div className="note-editor__tools">
          <button className="ws-icon-button" type="button" aria-pressed={entry.pinned} aria-label={entry.pinned ? 'Unpin note' : 'Pin note to the top'} title={entry.pinned ? 'Unpin' : 'Pin to the top'} disabled={readOnly} onClick={() => setMeta({ pinned: !entry.pinned })}>{entry.pinned ? <PinOff size={17} aria-hidden="true" /> : <Pin size={17} aria-hidden="true" />}</button>
          <button className="ws-icon-button" type="button" aria-label="Download as Markdown" title="Download as Markdown" onClick={download}><Download size={17} aria-hidden="true" /></button>
          <button className="ws-icon-button" type="button" aria-label="Delete note" title="Delete" disabled={readOnly} onClick={remove}><Trash2 size={17} aria-hidden="true" /></button>
        </div>
      </div>

      {state === 'conflict' && (
        <div className="note-banner" role="alert">
          <p><strong>This note changed somewhere else.</strong> Choose which text to keep.</p>
          <div className="ws-form__row">
            <button className="button button--small button--primary" type="button" onClick={() => saver.keepMine()}>Keep mine</button>
            <button className="button button--small button--secondary" type="button" onClick={takeTheirs}>Use theirs</button>
          </div>
        </div>
      )}
      {state === 'failed' && (
        <div className="note-banner" role="alert">
          <p>{problem} Your text is still here.</p>
          <button className="button button--small button--primary" type="button" onClick={() => saver.flush()}>Retry</button>
        </div>
      )}

      <label className="sr-only" htmlFor="note-title">Title</label>
      <input id="note-title" ref={titleRef} className="note-editor__title" value={title} placeholder="Untitled note" maxLength={200} readOnly={readOnly} onChange={(e) => changeTitle(e.target.value)} onBlur={() => saver.flush()} />

      <div className="note-editor__meta">
        <label className="note-field"><span>Project</span>
          <select value={entry.projectId ?? ''} disabled={readOnly} onChange={(e) => setMeta({ projectId: e.target.value || null })}>
            <option value="">No project</option>
            {projects.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            {project?.archived && <option value={project.id}>{project.name} (archived)</option>}
          </select>
        </label>
        <label className="note-field note-field--tags"><span>Tags</span>
          <input key={entry.tags.join()} defaultValue={entry.tags.join(', ')} placeholder="Separate with commas" readOnly={readOnly} onBlur={(e) => saveTags(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') saveTags(e.target.value) }} />
        </label>
        <div className="segmented" role="group" aria-label="Note view">
          <button type="button" aria-pressed={mode === 'write'} onClick={() => setMode('write')}>Write</button>
          <button type="button" aria-pressed={mode === 'preview'} onClick={() => setMode('preview')}>Preview</button>
        </div>
      </div>

      {mode === 'write' ? (
        <>
          <label className="sr-only" htmlFor="note-body">Text</label>
          <textarea id="note-body" className="note-editor__body" value={body} readOnly={readOnly} maxLength={LIMITS.noteBody} placeholder="Write here. Markdown works: ## heading, - list, **bold**." onChange={(e) => changeBody(e.target.value)} onBlur={() => saver.flush()} />
        </>
      ) : (
        <div className="note-editor__preview reader__doc" tabIndex={0}>
          {body.trim() ? renderBlocks(body.split('\n'), 'note') : <p className="muted">Nothing written yet.</p>}
        </div>
      )}
      <p className="note-editor__count muted">{body.length.toLocaleString('en-GB')} / {LIMITS.noteBody.toLocaleString('en-GB')} characters</p>
    </article>
  )
}
