import { useEffect } from 'react'
import { Check, Plus, TriangleAlert } from 'lucide-react'
import { api } from '../../../lib/api'
import { isLive } from '../data/store'
import { useQueryParam } from '../../../hooks/useQueryParam'
import { navigate } from '../../../app/router'
import { PageHeader, ViewTabs, Section, SplitLayout, PreviewAction, Fields } from '../components/layout'
import { EmptyState, StateGate } from '../components/states'
import { ChangeEntry, ChangePanel, RequirementPanel, RequirementRow } from '../components/records'
import NoteList from '../components/NoteList'
import ProjectWork from '../components/ProjectWork'
import { DueLabel, Flag, ProgressBar, StatusBadge } from '../components/badges'
import { createNote, data } from '../data/store'
import { coverage, get, nextMilestone, notesFor, requirementLinks, projectCounts, projectHealth, projectProgress, scoped } from '../data/selectors'
import { pastEnd } from '../data/plan'
import { dayGroup, formatDate } from '../data/format'
import '../../../styles/notes.css'

const TABS = [['overview', 'Overview'], ['work', 'Work'], ['specs', 'Specs'], ['notes', 'Notes'], ['history', 'History']]

function Phases({ project }) {
  return (
    <ol className="phases" aria-label="Project phases">
      {project.phases.map((phase, i) => (
        <li className="phases__step" key={phase} data-state={i < project.phaseIndex ? 'done' : i === project.phaseIndex ? 'current' : 'next'} aria-current={i === project.phaseIndex ? 'step' : undefined}>
          <span className="phases__dot">{i < project.phaseIndex ? <Check size={12} aria-hidden="true" /> : i + 1}</span><span>{phase}</span>
        </li>
      ))}
    </ol>
  )
}

function Overview({ project }) {
  const progress = projectProgress(project.id)
  const next = nextMilestone(project.id)
  const cov = coverage(project.id)
  const counts = projectCounts(project.id)
  const recent = scoped(data().changes, project.id).sort((a, b) => b.at.localeCompare(a.at)).slice(0, 3)
  return (
    <>
      <section className="progress-statement" aria-labelledby="ov-progress">
        <h2 id="ov-progress">{progress.total ? `${progress.done} of ${progress.total} tasks done` : 'No tasks yet'}</h2>
        <ProgressBar value={progress.done} max={progress.total} label={`${project.name} tasks done`} />
        <p className="muted">Requirements {cov.complete}/{cov.total} complete · {counts.notes} note{counts.notes === 1 ? '' : 's'}</p>
      </section>
      <Section title="Next milestone" id="ov-next">
        {next ? (
          <a className="row" href={`/projects/${project.id}?view=work&select=${next.id}`}>
            <span className="row__main"><span className="row__title">{next.title}</span><span className="row__meta"><span>{next.description}</span></span></span>
            <span className="row__side"><DueLabel due={next.due} /></span>
          </a>
        ) : <p className="muted">No open milestones.</p>}
      </Section>
      <Phases project={project} />
      <Section title="Recent changes" id="ov-recent" action={<a className="ws-link" href={`/projects/${project.id}?view=history`}>All history</a>}>
        {recent.length ? <ul className="feed">{recent.map((c) => <ChangeEntry key={c.id} change={c} selected={false} onSelect={(id) => navigate(`/projects/${project.id}?view=history&select=${id}`)} />)}</ul> : <p className="muted">No changes recorded yet.</p>}
      </Section>
      <Section title="About" id="ov-about" className="ws-section--quiet">
        <p>{project.objective}</p>
        <Fields items={[['Dates', `${formatDate(project.start)} – ${formatDate(project.end)}`], ['Category', project.category], ['Tags', project.tags.join(', ') || null]]} />
      </Section>
    </>
  )
}

function CoverageMatrix({ list, select, setSelect }) {
  return (
    <div className="table-wrap">
      <table className="table coverage">
        <caption className="sr-only">Requirements against the tasks that carry them</caption>
        <thead><tr><th scope="col">Requirement</th><th scope="col">Tasks</th><th scope="col">Status</th></tr></thead>
        <tbody>
          {list.map((r) => {
            const links = requirementLinks(r)
            return (
              <tr key={r.id} className={select === r.id ? 'coverage__row--selected' : ''}>
                <th scope="row"><button type="button" className="coverage__open" onClick={() => setSelect(r.id)}><code className="req-id">{r.key ?? r.id}</code> {r.title}</button></th>
                <td>{links.gaps.task ? <span className="gap"><TriangleAlert size={12} aria-hidden="true" /> No work yet</span> : `${links.tasks.length} task${links.tasks.length === 1 ? '' : 's'}`}</td>
                <td><StatusBadge domain="requirement" status={r.status} />{r.verified && <> <Flag name="Verified" /></>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Specs({ project, select, setSelect }) {
  const [mode, setMode] = useQueryParam('mode', 'list')
  const list = scoped(data().requirements, project.id)
  const selected = select ? get('requirement', select) : null
  return (
    <>
      {list.length > 0 && (
        <div className="segmented" role="group" aria-label="Layout">
          <button type="button" aria-pressed={mode !== 'coverage'} onClick={() => setMode(null)}>List</button>
          <button type="button" aria-pressed={mode === 'coverage'} onClick={() => setMode('coverage')}>Coverage</button>
        </div>
      )}
      <SplitLayout panel={selected && <RequirementPanel requirement={selected} onClose={() => setSelect(null)} />}>
        {!list.length ? <EmptyState title="No requirements yet" body="Requirements say what must be true when the project is done." action={<PreviewAction label="Add requirement" variant="primary" record={project} />} />
          : mode === 'coverage' ? <CoverageMatrix list={list} select={select} setSelect={setSelect} />
          : <ul className="rows">{list.map((r) => <li key={r.id}><RequirementRow requirement={r} selected={select === r.id} onSelect={setSelect} /></li>)}</ul>}
      </SplitLayout>
    </>
  )
}

function Notes({ project }) {
  const list = notesFor(project.id)
  const href = (note) => `/notes?note=${note.id}&project=${project.id}`
  const add = async () => {
    const id = await createNote({ projectId: project.id })
    if (id) navigate(`/notes?note=${id}&project=${project.id}`)
  }
  const button = !project.archived && <button className="button button--small button--primary" type="button" onClick={add}><Plus size={16} aria-hidden="true" /> New note</button>
  if (!list.length) return <EmptyState title="No notes yet" body="Plans, ideas, and anything else about this project." action={button} />
  return (
    <>
      {button}
      <NoteList notes={list} href={href} showProject={false} />
    </>
  )
}

function History({ project, select, setSelect }) {
  const list = scoped(data().changes, project.id).sort((a, b) => b.at.localeCompare(a.at))
  const selected = select ? get('change', select) : null
  const groups = []
  list.forEach((c) => { const key = dayGroup(c.at); const last = groups[groups.length - 1]; if (last?.[0] === key) last[1].push(c); else groups.push([key, [c]]) })
  return (
    <SplitLayout panel={selected && <ChangePanel change={selected} onClose={() => setSelect(null)} />}>
      {groups.length ? groups.map(([label, items]) => (
        <Section title={label} id={`h-${label}`} key={label} className="group"><ul className="feed">{items.map((c) => <ChangeEntry key={c.id} change={c} selected={select === c.id} onSelect={setSelect} />)}</ul></Section>
      )) : <EmptyState title="No history yet" body="Changes to tasks, milestones, and requirements are listed here as you make them." />}
    </SplitLayout>
  )
}

export default function ProjectPage({ projectId }) {
  const [view, setView] = useQueryParam('view', 'overview')
  const [select, setSelect] = useQueryParam('select')
  const project = get('project', projectId)
  // Remember which projects were opened last (Home's "Your projects"). Fire and forget; reads never write.
  useEffect(() => { if (isLive() && project) api.post(`/projects/${project.id}/open`).catch(() => {}) }, [project?.id]) // eslint-disable-line react-hooks/exhaustive-deps
  if (!project) {
    return (
      <>
        <PageHeader title="Project not found" crumbs={[['Projects', '/projects'], ['Not found']]} />
        <EmptyState title="We couldn’t find that project" body="It may have been removed, or the link is wrong." action={<a className="button button--small button--secondary" href="/projects">Back to Projects</a>} />
      </>
    )
  }
  const health = projectHealth(project.id)
  const counts = projectCounts(project.id)
  const tabs = TABS.map(([id, label]) => ({ id, label, count: { work: counts.tasks, specs: counts.requirements, notes: counts.notes, history: counts.changes }[id] }))
  const shown = view === 'files' ? 'notes' : view // old links
  const Body = { overview: Overview, work: ProjectWork, specs: Specs, notes: Notes, history: History }[shown] || Overview
  const late = pastEnd(project, data().tasks)
  const change = (next) => { setSelect(null); setView(next === 'overview' ? null : next) }

  return (
    <>
      <PageHeader title={project.name} metaTitle={project.name} crumbs={[['Projects', '/projects']]} description={project.description}
        action={<><StatusBadge domain="project" status={project.archived ? 'Archived' : project.status} />{project.status === 'Active' && <StatusBadge domain="health" status={health} />}<PreviewAction label="Edit project" variant="quiet" record={project} /></>} />
      {project.session && <p className="note">Created for this session only. It disappears when you reload.</p>}
      {late.length > 0 && !project.archived && (
        <p className="plan-warning" role="note">
          <TriangleAlert size={16} aria-hidden="true" />
          <span>{late.length} task{late.length === 1 ? ' is' : 's are'} due after the project ends on {formatDate(project.end)}. <a className="ws-link" href={`/projects/${project.id}?view=work&mode=chart`}>See the chart</a></span>
        </p>
      )}
      <ViewTabs tabs={tabs} value={shown} onChange={change} label="Project sections" />
      <StateGate empty={{ title: 'Nothing here yet', body: 'Add the first record to get started.' }}>
        <Body project={project} select={select} setSelect={setSelect} />
      </StateGate>
    </>
  )
}
