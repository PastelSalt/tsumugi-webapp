import { useState } from 'react'
import { NotebookPen, Pin, Plus } from 'lucide-react'
import { useQueryParam } from '../../../hooks/useQueryParam'
import { navigate } from '../../../app/router'
import { PageHeader, Toolbar, FilterField } from '../components/layout'
import { EmptyState, NoResults, StateGate } from '../components/states'
import NoteList from '../components/NoteList'
import NoteEditor from '../components/NoteEditor'
import { createNote, data, isLive } from '../data/store'
import { activeProjects, get, notesFor, noteExcerpt } from '../data/selectors'
import { api } from '../../../lib/api'
import '../../../styles/notes.css'

/** Signed in, the list holds only excerpts, so the server also searches the full text. */
function useServerMatches(query) {
  const [result, setResult] = useState({ query: '', ids: null })
  const search = (value) => {
    const q = value.trim()
    if (!isLive() || q.length < 2) return
    api.get('/notes', { q }).then((notes) => setResult({ query: q, ids: new Set(notes.map((n) => n.id)) })).catch(() => {})
  }
  return [result.query === query.trim() ? result.ids : null, search]
}

export default function NotesPage() {
  const [noteId, setNoteId] = useQueryParam('note')
  const [project, setProject] = useQueryParam('project', 'all')
  const [tag, setTag] = useQueryParam('tag', 'all')
  const [search, setSearch] = useState('')
  const [found, searchServer] = useServerMatches(search)

  const open = noteId ? get('note', noteId) : null
  const needle = search.trim().toLowerCase()
  const list = notesFor(project).filter((n) => (tag === 'all' || n.tags.includes(tag))
    && (!needle || `${n.title} ${n.body ?? noteExcerpt(n)} ${n.tags.join(' ')}`.toLowerCase().includes(needle) || found?.has(n.id)))
  const tags = [...new Set(data().notes.flatMap((n) => n.tags))].sort()
  const filterCount = (project !== 'all') + (tag !== 'all')
  const reset = () => { setProject(null); setTag(null); setSearch('') }
  const add = async () => {
    const chosen = project !== 'all' && project !== 'none' ? project : null
    const id = await createNote({ projectId: chosen })
    if (id) { setSearch(''); setNoteId(id) }
  }
  const newButton = <button className="button button--small button--primary" type="button" onClick={add}><Plus size={16} aria-hidden="true" /> New note</button>

  return (
    <>
      <PageHeader title="Notes" description="Your notepad. Keep a note on its own, or with a project." action={newButton} />
      <StateGate empty={{ title: 'Write your first note', body: 'Ideas, plans, and anything you want to keep.', action: newButton }}>
        <div className={noteId ? 'notes notes--open' : 'notes'}>
          <div className="notes__side">
            <Toolbar search={search} onSearch={(v) => { setSearch(v); searchServer(v) }} placeholder="Search notes"
              filter={{ count: filterCount, onReset: reset, content: (
                <>
                  <FilterField label="Project" value={project} onChange={(v) => setProject(v === 'all' ? null : v)} options={[['all', 'All notes'], ['none', 'No project'], ...activeProjects().map((p) => [p.id, p.name])]} />
                  {tags.length > 0 && <FilterField label="Tag" value={tag} onChange={(v) => setTag(v === 'all' ? null : v)} options={[['all', 'Any tag'], ...tags.map((t) => [t, `#${t}`])]} />}
                </>
              ) }} />
            {list.length ? <NoteList notes={list} selected={noteId} onSelect={setNoteId} />
              : data().notes.length ? <NoResults onClear={reset} />
                : <EmptyState icon={NotebookPen} title="Write your first note" body="Ideas, plans, and anything you want to keep. A note can stand alone or belong to a project." action={newButton} />}
          </div>
          {noteId ? (
            open ? <NoteEditor key={open.id} id={open.id} onClose={() => setNoteId(null)} onDeleted={() => navigate('/notes', { replace: true, focus: false })} />
              : <div className="note-editor note-editor--message" role="alert"><p>That note is no longer here.</p><button className="button button--small button--secondary" type="button" onClick={() => setNoteId(null)}>Back to notes</button></div>
          ) : (
            <div className="notes__blank" aria-hidden="true"><Pin size={22} /><p>Choose a note to read or change it.</p></div>
          )}
        </div>
      </StateGate>
    </>
  )
}
