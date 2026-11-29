import { Download } from 'lucide-react'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { useQueryParam } from '../../../hooks/useQueryParam'
import { PreviewAction, SplitLayout } from './layout'
import { EmptyState } from './states'
import { MilestoneGroup, MilestonePanel, TaskPanel, TaskRow } from './records'
import { DueLabel } from './badges'
import CalendarView from './CalendarView'
import Gantt from './Gantt'
import { data, isLive } from '../data/store'
import { get, tasksOfMilestone } from '../data/selectors'
import { nextDeadlines, openingDay } from '../data/deadlines'
import { tasksCsv } from '../data/csv'
import { DEMO_TODAY } from '../data/format'
import '../../../styles/gantt.css'

function ExportCsv({ project, tasks, milestones }) {
  if (isLive()) return <a className="button button--small button--quiet plan__export" href={`/api/v1/projects/${project.id}/tasks.csv`} download><Download size={15} aria-hidden="true" /> Export CSV</a>
  const save = () => {
    const url = URL.createObjectURL(new Blob([tasksCsv(tasks, milestones)], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `${project.id}-tasks.csv` }).click()
    URL.revokeObjectURL(url)
  }
  return <button type="button" className="button button--small button--quiet plan__export" onClick={save}><Download size={15} aria-hidden="true" /> Export CSV</button>
}

/** The project's month, opening on the next deadline, with the next five beside it. */
function ProjectMonth({ project, tasks, milestones, select, setSelect }) {
  const [month, setMonth] = useQueryParam('month')
  const [day, setDay] = useQueryParam('day')
  const next = nextDeadlines(tasks, milestones, DEMO_TODAY)
  return (
    <div className="plan-month">
      <CalendarView month={month} onMonth={setMonth} day={day} onDay={setDay} defaultDay={openingDay(tasks, milestones, DEMO_TODAY)} matches={(t) => t.projectId === project.id}
        project={project.id} endDate={project.end} showProject={false} selectedId={select} onSelectTask={setSelect} />
      <section className="plan-month__next" aria-label="Next up">
        <h3>Next up</h3>
        {next.length ? (
          <ul className="rows rows--tight">{next.map(({ kind, record }) => (
            <li key={record.id}>
              <button type="button" className={`row row--button ${select === record.id ? 'row--selected' : ''}`} onClick={() => setSelect(record.id)}>
                <span className="row__main"><span className="row__title">{record.title}</span><span className="row__meta"><span>{kind === 'task' ? 'Task' : 'Milestone'}</span></span></span>
                <span className="row__side"><DueLabel due={record.due} /></span>
              </button>
            </li>
          ))}</ul>
        ) : <p className="muted">Nothing ahead has a date.</p>}
      </section>
    </div>
  )
}

/** The project's Work tab: the list, the chart, the month, or chart and month together. */
export default function ProjectWork({ project, select, setSelect }) {
  const wide = useMediaQuery('(min-width: 1024px)')
  const [param, setMode] = useQueryParam('mode', 'list')
  const asked = param === 'timeline' ? 'chart' : ['chart', 'month', 'both'].includes(param) ? param : 'list' // older links
  const mode = asked === 'both' && !wide ? 'chart' : asked
  const milestones = data().milestones.filter((m) => m.projectId === project.id).sort((a, b) => a.due.localeCompare(b.due))
  const tasks = data().tasks.filter((t) => t.projectId === project.id)
  const loose = tasks.filter((t) => !t.milestoneId)
  const task = select ? get('task', select) : null
  const milestone = select && !task ? get('milestone', select) : null
  const close = () => setSelect(null)
  const panel = task ? <TaskPanel task={task} onClose={close} onOpen={setSelect} /> : milestone ? <MilestonePanel milestone={milestone} onClose={close} /> : null
  const empty = !milestones.length && !tasks.length
  const views = [['list', 'List'], ['chart', 'Chart'], ['month', 'Month'], ...(wide ? [['both', 'Both']] : [])]
  const chart = <Gantt project={project} tasks={tasks} milestones={milestones} selectedId={select} onSelect={setSelect} fill={mode === 'both'} />
  const month = <ProjectMonth project={project} tasks={tasks} milestones={milestones} select={select} setSelect={setSelect} />

  return (
    <div className="plan">
      <div className="plan__tools">
        <div className="segmented" role="group" aria-label="View">
          {views.map(([id, text]) => <button type="button" key={id} aria-pressed={mode === id} onClick={() => setMode(id === 'list' ? null : id)}>{text}</button>)}
        </div>
        {!project.archived && <PreviewAction label="Add milestone" variant="quiet" record={project} />}
        {tasks.length > 0 && <ExportCsv project={project} tasks={tasks} milestones={milestones} />}
      </div>
      <SplitLayout panel={panel}>
        {empty ? <EmptyState title="No work yet" body="Press Q to add a task to this project." />
          : mode === 'chart' ? chart
          : mode === 'month' ? month
          : mode === 'both' ? <>{chart}{month}</>
          : (
            <div className="groups">
              {milestones.map((m) => <MilestoneGroup key={m.id} milestone={m} tasks={tasksOfMilestone(m.id)} selectedId={select} onSelect={setSelect} />)}
              {loose.length > 0 && (
                <details className="milestone-group" open><summary><span className="milestone-group__title">No milestone</span></summary>
                  <ul className="rows rows--tight">{loose.map((t) => <li key={t.id}><TaskRow task={t} selected={select === t.id} onSelect={setSelect} /></li>)}</ul>
                </details>
              )}
            </div>
          )}
      </SplitLayout>
    </div>
  )
}
