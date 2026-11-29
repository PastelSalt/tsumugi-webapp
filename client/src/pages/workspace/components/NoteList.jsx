import { Pin } from 'lucide-react'
import { get, noteExcerpt } from '../data/selectors'
import { formatDate } from '../data/format'

/** Notes as rows. With `href` each row is a link; otherwise selecting one calls `onSelect`. */
export default function NoteList({ notes, selected, onSelect, href, showProject = true }) {
  return (
    <ul className="rows rows--tight note-list">
      {notes.map((note) => {
        const content = (
          <span className="row__main">
            <span className="row__title">{note.pinned && <Pin size={13} aria-label="Pinned" />} {note.title}</span>
            <span className="note-list__excerpt">{noteExcerpt(note) || 'No text yet'}</span>
            <span className="row__meta">
              {showProject && <span>{note.projectId ? get('project', note.projectId)?.name ?? 'Project' : 'No project'}</span>}
              <span>{formatDate(note.updatedAt)}</span>
              {note.tags.slice(0, 3).map((t) => <span key={t}>#{t}</span>)}
            </span>
          </span>
        )
        const className = `row note-list__row ${selected === note.id ? 'row--selected' : ''}`
        return (
          <li key={note.id}>
            {href ? <a className={className} href={href(note)}>{content}</a>
              : <button type="button" className={`${className} row--button`} aria-pressed={selected === note.id} onClick={() => onSelect(note.id)}>{content}</button>}
          </li>
        )
      })}
    </ul>
  )
}
