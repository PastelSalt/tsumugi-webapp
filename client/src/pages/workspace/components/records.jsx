import { useState } from 'react'
import { ArrowUp, Check, ChevronDown, Circle, OctagonX, CircleCheckBig, Loader } from 'lucide-react'
import { get, criteriaProgress, milestoneProgress, milestoneState, recordTitle, reqLabel, requirementLinks, tasksOfMilestone } from '../data/selectors'
import { formatDate, timeAgo } from '../data/format'
import { DueLabel, Flag, ProgressBar, RelationChip, StatusBadge } from './badges'
import { DetailPanel, Fields, PreviewAction } from './layout'
import LinkedText from './LinkedText'
import { BackTo, TaskLink, Updates, WaitingFlag, WaitsOn } from './TaskPlanning'
import { data, isLive } from '../data/store'
import { toggleCriterion, toggleSubtask } from '../data/liveActions'
import { moveToTomorrow, setDue, setStart, setStatus, toggleBlocked, toggleDone, togglePriority } from '../data/actions'
import { waitingOn } from '../data/plan'
import { WORK_STATUSES } from '../data/status'

/** A row that is a link when `href` is given, otherwise a selectable button. */
function RowShell({ href, onSelect, id, selected, className, children }) {
  const props = href ? { href } : { type: 'button', onClick: () => onSelect(id), 'aria-pressed': Boolean(selected) }
  const Element = href ? 'a' : 'button'
  return <Element className={`row ${className} ${selected ? 'row--selected' : ''}`} {...props}>{children}</Element>
}

const STATUS_ICONS = { 'To do': Circle, Doing: Loader, Done: CircleCheckBig }

/** Lens block: why a record exists (what is above it) and what it becomes (what follows from it). */
export function LensBlock({ why = [], becomes = [], emptyWhy, emptyBecomes }) {
  return (
    <div className="lens">
      <div><h3>Why it exists</h3>{why.length ? <div className="chip-list">{why}</div> : <p className="muted">{emptyWhy}</p>}</div>
      <div><h3>What it becomes</h3>{becomes.length ? <div className="chip-list">{becomes}</div> : <p className="muted">{emptyBecomes}</p>}</div>
    </div>
  )
}

export function TaskRow({ task, selected, onSelect, href, showProject = false }) {
  const subtasksDone = task.subtasks.filter((s) => s.done).length
  const isDone = task.status === 'Done'
  const Icon = STATUS_ICONS[task.status]
  const content = (
    <>
      <span className="row__main">
        <span className="row__title">{task.title}<span className="sr-only"> ({task.status})</span></span>
        <span className="row__meta">
          {showProject && <span>{get('project', task.projectId).name}</span>}
          {task.priority === 'high' && <span className="meta-flag"><ArrowUp size={12} aria-hidden="true" />High</span>}
          {task.subtasks.length > 0 && <span>{subtasksDone}/{task.subtasks.length}<span className="sr-only"> subtasks done</span></span>}
          {task.blocked && <span className="meta-flag meta-flag--danger"><OctagonX size={12} aria-hidden="true" />Blocked</span>}
          {!isDone && <WaitingFlag count={waitingOn(task, data().tasks).length} />}
          {task.session && <span className="session-tag">Session only</span>}
        </span>
      </span>
      <span className="row__side"><DueLabel due={task.due} done={isDone} /></span>
    </>
  )
  return (
    <div className={`row task-row task-row--${task.status.replace(' ', '').toLowerCase()} ${selected ? 'row--selected' : ''}`}>
      <button type="button" className="task-row__check" aria-pressed={isDone} aria-label={isDone ? `Mark "${task.title}" as not done` : `Mark "${task.title}" as done`} onClick={() => toggleDone(task)}>
        <Icon size={22} aria-hidden="true" />
      </button>
      {href
        ? <a className="task-row__open" href={href}>{content}</a>
        : <button type="button" className="task-row__open" aria-pressed={Boolean(selected)} onClick={() => onSelect(task.id)}>{content}</button>}
    </div>
  )
}

/** A milestone with its tasks underneath (project Work tab). */
export function MilestoneGroup({ milestone, tasks, selectedId, onSelect, defaultOpen = true }) {
  const state = milestoneState(milestone)
  const progress = milestoneProgress(milestone.id)
  const after = milestone.afterId ? get('milestone', milestone.afterId) : null
  return (
    <details className="milestone-group" open={defaultOpen}>
      <summary>
        <ChevronDown className="milestone-group__chevron" size={16} aria-hidden="true" />
        <span className="milestone-group__title">{milestone.title}</span>
        <span className="milestone-group__meta">
          <StatusBadge domain="derived" status={state} />
          {milestone.blocked && <Flag name="Blocked" />}
          <DueLabel due={milestone.due} done={state === 'Done'} />
          <ProgressBar value={progress.done} max={progress.total} label={`${milestone.title} tasks done`} />
          {after && <span className="muted">after {after.title}</span>}
        </span>
      </summary>
      <ul className="rows rows--tight">
        {tasks.map((task) => <li key={task.id}><TaskRow task={task} selected={selectedId === task.id} onSelect={onSelect} /></li>)}
        {tasks.length === 0 && <li className="board__empty">No tasks yet</li>}
      </ul>
    </details>
  )
}

export function RequirementRow({ requirement, selected, onSelect, href }) {
  const criteria = criteriaProgress(requirement)
  const links = requirementLinks(requirement)
  return (
    <RowShell href={href} onSelect={onSelect} id={requirement.id} selected={selected} className="req-row">
      <span className="row__main">
        <span className="row__title"><code className="req-id">{requirement.key ?? requirement.id}</code> {requirement.title}</span>
        <span className="row__meta">
          <span>{criteria.total ? `${criteria.met}/${criteria.total} criteria` : 'No criteria'}</span>
          <span>{links.tasks.length} task{links.tasks.length === 1 ? '' : 's'}</span>
          {links.gaps.task && <span className="gap">No work yet</span>}
        </span>
      </span>
      <span className="row__side">
        <StatusBadge domain="requirement" status={requirement.status} />
        {requirement.verified && <Flag name="Verified" />}
      </span>
    </RowShell>
  )
}

export function ChangeEntry({ change, selected, onSelect }) {
  return (
    <li className="feed__item">
      <span className="feed__dot" aria-hidden="true" />
      <button type="button" className={`row row--button feed__card ${selected ? 'row--selected' : ''}`} aria-pressed={selected} onClick={() => onSelect(change.id)}>
        <span className="row__main">
          <span className="row__title">{change.summary}</span>
          <span className="row__meta">
            <span>{change.recordType}: {get(change.recordType.toLowerCase(), change.recordId)?.name || get(change.recordType.toLowerCase(), change.recordId)?.title || change.recordId}</span>
            <time dateTime={change.at} title={change.at.replace('T', ' ')}>{timeAgo(change.at)}</time>
          </span>
        </span>
        <span className="row__side">{change.reviewed && <Flag name="Reviewed" />}</span>
      </button>
    </li>
  )
}

/* Detail panels: full record, relationships as chips, and preview-only actions. */

export function TaskPanel({ task, onClose, onOpen }) {
  // The way back after opening a task this one waits on. Choosing a task any other way forgets it.
  const [trail, setTrail] = useState([])
  const back = trail.length && trail[trail.length - 1].to === task.id ? trail[trail.length - 1].from : null
  const follow = (id) => { setTrail((list) => [...(back ? list : []), { from: task.id, to: id }]); onOpen(id) }
  const goBack = () => { setTrail((list) => list.slice(0, -1)); onOpen(back) }
  const readOnly = Boolean(get('project', task.projectId)?.archived)
  const milestone = task.milestoneId ? get('milestone', task.milestoneId) : null
  const isDone = task.status === 'Done'
  return (
    <DetailPanel title={task.title} kicker={`Task · ${get('project', task.projectId).name}`} onClose={onClose}
      actions={<>
        <button className="button button--small button--primary" type="button" onClick={() => toggleDone(task)}>{isDone ? 'Reopen' : 'Mark done'}</button>
        <button className="button button--small button--secondary" type="button" onClick={() => moveToTomorrow(task)}>Move to tomorrow</button>
        <PreviewAction label="Edit task" record={task} />
      </>}>
      <div className="chip-list"><StatusBadge domain="work" status={task.status} />{task.recurrence && <span className="chip"><span>Repeats {task.recurrence.freq}</span></span>}{task.blocked && <Flag name="Blocked" />}{task.priority === 'high' && <Flag name="High" label="High priority" />}</div>
      {onOpen && <BackTo id={back} onBack={goBack} />}
      {task.notes && <LinkedText text={task.notes} />}
      <TaskLink key={`link-${task.id}`} task={task} readOnly={readOnly} />
      <div className="task-controls">
        <div className="segmented" role="group" aria-label="Status">
          {WORK_STATUSES.map((status) => <button type="button" key={status} aria-pressed={task.status === status} onClick={() => setStatus(task, status)}>{status}</button>)}
        </div>
        <div className="task-controls__dates">
          <label className="field task-controls__date"><span>Start date</span>
            <input type="date" value={task.start || ''} max={task.due || undefined} onChange={(event) => setStart(task, event.target.value)} />
          </label>
          <label className="field task-controls__date"><span>Due date</span>
            <input type="date" value={task.due || ''} onChange={(event) => setDue(task, event.target.value)} />
          </label>
        </div>
        <div className="task-controls__flags">
          <label className="field--check"><input type="checkbox" checked={task.blocked} onChange={() => toggleBlocked(task)} /> <span>Blocked</span></label>
          <label className="field--check"><input type="checkbox" checked={task.priority === 'high'} onChange={() => togglePriority(task)} /> <span>High priority</span></label>
        </div>
      </div>
      <Fields items={[['Milestone', milestone?.title ?? 'None']]} />
      {onOpen && <WaitsOn task={task} onOpen={follow} readOnly={readOnly} />}
      {task.subtasks.length > 0 && (
        <div><h3>Subtasks</h3><ul className="checklist">{task.subtasks.map((s, i) => (
          <li key={s.text} data-done={s.done}>
            {isLive()
              ? <button type="button" className="checklist__toggle" aria-pressed={s.done} onClick={() => toggleSubtask(task, i)}>{s.done ? <Check size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}<span>{s.text}</span><span className="sr-only">{s.done ? ' (done, press to undo)' : ' (not done, press to mark done)'}</span></button>
              : <>{s.done ? <Check size={16} aria-label="Done" /> : <Circle size={16} aria-label="Not done" />}{s.text}</>}
          </li>
        ))}</ul></div>
      )}
      <Updates key={`updates-${task.id}`} task={task} readOnly={readOnly} />
      <LensBlock
        why={[<RelationChip type="Project" id={task.projectId} key="p" />, ...(milestone ? [<RelationChip type="Milestone" id={milestone.id} key="m" />] : []), ...task.requirementIds.map((id) => <RelationChip type="Requirement" id={id} label={reqLabel(id)} key={id} />)]}
        becomes={task.changeIds.map((id) => <RelationChip type="Change" id={id} key={id} />)}
        emptyWhy="Not linked to a requirement yet." emptyBecomes="No changes yet."
      />
      {task.session && <p className="note">Added for this session only. It disappears when you reload.</p>}
      {task.edited && <p className="note">Changed in this session. Undo with Ctrl+Z (Cmd+Z on a Mac); a reload restores the sample data.</p>}
    </DetailPanel>
  )
}

export function MilestonePanel({ milestone, onClose }) {
  const state = milestoneState(milestone)
  const tasks = tasksOfMilestone(milestone.id)
  return (
    <DetailPanel title={milestone.title} kicker={`Milestone · ${get('project', milestone.projectId).name}`} onClose={onClose}
      actions={<><PreviewAction label="Edit milestone" variant="primary" record={milestone} /><PreviewAction label={milestone.done ? "Reopen" : "Mark done"} record={milestone} /></>}>
      <div className="chip-list"><StatusBadge domain="derived" status={state} />{milestone.blocked && <Flag name="Blocked" />}</div>
      <p>{milestone.description}</p>
      <Fields items={[['Starts', formatDate(milestone.start)], ['Due', <DueLabel due={milestone.due} done={state === 'Done'} key="d" />], ['After', milestone.afterId ? get('milestone', milestone.afterId).title : null]]} />
      <div><h3>Tasks</h3><div className="chip-list">{tasks.length ? tasks.map((t) => <RelationChip type="Task" id={t.id} key={t.id} />) : <span className="muted">No tasks yet.</span>}</div></div>
    </DetailPanel>
  )
}

export function RequirementPanel({ requirement, onClose }) {
  const links = requirementLinks(requirement)
  return (
    <DetailPanel title={requirement.title} kicker={`${requirement.key ?? requirement.id} · ${get('project', requirement.projectId).name}`} onClose={onClose}
      actions={<><PreviewAction label="Mark met" variant="primary" record={requirement} /><PreviewAction label="Mark verified" record={requirement} /><PreviewAction label="Link work" record={requirement} /></>}>
      <div className="chip-list"><StatusBadge domain="requirement" status={requirement.status} />{requirement.verified && <Flag name="Verified" />}{requirement.type && <span className="chip"><span>{requirement.type}</span></span>}</div>
      <p>{requirement.description}</p>
      <div><h3>Acceptance criteria</h3>
        {requirement.acceptance.length
          ? <ul className="checklist">{requirement.acceptance.map((c, i) => (
              <li key={c.text} data-done={c.met}>
                {isLive()
                  ? <button type="button" className="checklist__toggle" aria-pressed={c.met} onClick={() => toggleCriterion(requirement, i)}>{c.met ? <Check size={16} aria-hidden="true" /> : <Circle size={16} aria-hidden="true" />}<span>{c.text}</span><span className="sr-only">{c.met ? ' (met, press to undo)' : ' (not met, press to mark met)'}</span></button>
                  : <>{c.met ? <Check size={16} aria-label="Met" /> : <Circle size={16} aria-label="Not met" />}{c.text}</>}
              </li>
            ))}</ul>
          : <p>No acceptance criteria defined. Add at least one before this can be marked met.</p>}
      </div>
      <LensBlock
        why={[<RelationChip type="Project" id={requirement.projectId} key="p" />, ...(links.milestone ? [<RelationChip type="Milestone" id={links.milestone.id} key="m" />] : [])]}
        becomes={links.tasks.map((t) => <RelationChip type="Task" id={t.id} key={t.id} />)}
        emptyWhy="Linked to the project objective." emptyBecomes="No work yet."
      />
      {links.gaps.task && <p className="gap-list"><span className="gap">No task yet</span></p>}
    </DetailPanel>
  )
}

export function ChangePanel({ change, onClose }) {
  return (
    <DetailPanel title={change.summary} kicker={`Change · ${get('project', change.projectId).name}`} onClose={onClose}
      actions={<PreviewAction label={change.reviewed ? "Mark not reviewed" : "Mark reviewed"} variant="primary" record={change} />}>
      <div className="chip-list">{change.reviewed ? <Flag name="Reviewed" /> : <StatusBadge domain="change" status="Recorded" />}</div>
      <Fields items={[['When', <time dateTime={change.at} key="t">{change.at.replace('T', ' ').slice(0, 16)}</time>], ['Affected', `${change.recordType}: ${recordTitle(change.recordType, change.recordId)}`]]} />
      <LensBlock
        why={[...change.taskIds.map((id) => <RelationChip type="Task" id={id} key={id} />), ...change.requirementIds.map((id) => <RelationChip type="Requirement" id={id} label={reqLabel(id)} key={id} />)]}
        becomes={[<RelationChip type={change.recordType} id={change.recordId} key="r" />]}
        emptyWhy="No linked work." emptyBecomes=""
      />
    </DetailPanel>
  )
}
