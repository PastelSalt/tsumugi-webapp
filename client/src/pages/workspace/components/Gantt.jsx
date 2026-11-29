import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Flag as FlagIcon, GripVertical, Hourglass } from 'lucide-react'
import { useMediaQuery } from '../../../hooks/useMediaQuery'
import { useQueryParam } from '../../../hooks/useQueryParam'
import { DEMO_TODAY, daysBetween, formatDate } from '../data/format'
import { DAY_WIDTH, barPosition, barState, chartItems, dragModeAt, draggedDates, ganttRange, groupByMilestone, monthSegments, openingDate, rangeDates, weekday } from '../data/gantt'
import { setDates, setMilestone } from '../data/actions'
import { data } from '../data/store'
import { waitingOn } from '../data/plan'
import { milestoneProgress, milestoneState } from '../data/selectors'
import { useBarDrag, usePan, useRowDrag } from './ganttDrag'
import '../../../styles/gantt.css'

const monthName = (month) => new Date(`${month}-01T00:00:00`).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })
const dates = (from, to) => (from === to ? formatDate(to) : `${formatDate(from)} to ${formatDate(to)}`)
const STATE_WORDS = { done: 'done', overdue: 'overdue', soon: 'due soon', open: '' }

const KEY = [
  ['gantt__bar--open', 'Open task'], ['gantt__bar--soon', 'Due within two days'], ['gantt__bar--overdue', 'Overdue'], ['gantt__bar--done', 'Done'],
  ['gantt__key-mile', 'Milestone, filled by tasks done'], ['gantt__key-today', 'Today'], ['gantt__key-end', 'Project end date'],
]

/**
 * A project's tasks on a time line, grouped under milestones. With a mouse, bars can be dragged to change dates and
 * tasks dragged onto another milestone; everyone can change both in the task panel.
 */
export default function Gantt({ project, tasks, milestones, selectedId, onSelect, fill = false }) {
  const phone = useMediaQuery('(max-width: 767px)')
  const [zoomParam, setZoom] = useQueryParam('zoom', 'day')
  const zoom = zoomParam === 'all' && phone ? 'day' : zoomParam
  const [showDone, setShowDone] = useState(false)
  const scroller = useRef(null)
  const [width, setWidth] = useState(800)
  const nameWidth = phone ? 132 : 250
  const readOnly = Boolean(project.archived)

  const done = tasks.filter((t) => t.status === 'Done').length
  // When everything is done, it shows without asking.
  const shown = showDone || done === tasks.length ? tasks : tasks.filter((t) => t.status !== 'Done')
  const items = chartItems(shown)
  const undated = shown.filter((t) => !t.due)
  const range = ganttRange(chartItems(tasks), DEMO_TODAY, zoom, project.end)
  const dayWidth = DAY_WIDTH[zoom] ?? Math.max(2, (width - nameWidth - 2) / range.days)
  const days = rangeDates(range)
  const offset = (date) => daysBetween(range.start, date) * dayWidth

  useEffect(() => {
    const element = scroller.current
    const observer = new ResizeObserver(() => setWidth(element.clientWidth))
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const scrollTo = (date, behavior = 'auto') => scroller.current?.scrollTo({ left: Math.max(0, offset(date) - (width - nameWidth) / 4), behavior })

  // Open on today (or on the work), and keep the view still when the range grows after a change of dates.
  const previous = useRef(null)
  useLayoutEffect(() => {
    const last = previous.current
    const open = tasks.filter((t) => t.status !== 'Done') // finished work does not decide where the chart opens
    if (!last || last.zoom !== zoom) scrollTo(openingDate(chartItems(open.length ? open : tasks), DEMO_TODAY))
    else if (last.start !== range.start) scroller.current.scrollLeft += daysBetween(range.start, last.start) * dayWidth
    previous.current = { zoom, start: range.start }
  }, [zoom, range.start]) // eslint-disable-line react-hooks/exhaustive-deps

  const barDrag = useBarDrag({ scroller, nameWidth, dayWidth, range, draggedDates, dragModeAt, onDrop: (task, next) => setDates(task, next.from, next.to) })
  const rowDrag = useRowDrag({
    scroller,
    onDrop: (task, group) => setMilestone(task, group === 'none' ? null : group, group === 'none' ? 'No milestone' : milestones.find((m) => m.id === group)?.title ?? 'a milestone'),
  })
  const pan = usePan(scroller)

  const groups = groupByMilestone(milestones, items.map((i) => i.task))
    // "No milestone" appears when it has tasks, and as a place to drop while one is dragged.
    .filter((g) => g.milestone || g.tasks.length || rowDrag.drag)
  const itemOf = new Map(items.map((i) => [i.task.id, i]))
  const step = (direction) => scroller.current?.scrollBy({ left: direction * (width - nameWidth) * 0.8, behavior: 'smooth' })

  const taskRow = (task) => {
    const item = itemOf.get(task.id)
    const live = barDrag.preview?.id === task.id ? barDrag.preview : item
    const position = barPosition(live.from, live.to, range.start, dayWidth)
    const state = barState(task, DEMO_TODAY)
    const waiting = task.status === 'Done' ? 0 : waitingOn(task, data().tasks).length
    const draggable = !readOnly && task.status !== 'Done'
    const label = [task.title, dates(live.from, live.to), task.status, STATE_WORDS[state] !== task.status.toLowerCase() && STATE_WORDS[state], task.blocked && 'blocked', waiting && `waiting on ${waiting}`].filter(Boolean).join(', ')
    const group = task.milestoneId ?? 'none'
    return (
      <li className={`gantt__row ${selectedId === task.id ? 'gantt__row--selected' : ''} ${rowDrag.drag?.target === group ? 'gantt__row--target' : ''}`} key={task.id} data-group={group}>
        <div className="gantt__name gantt__name--task">
          {!readOnly && <span className="gantt__grip" aria-hidden="true" title="Drag to a milestone" onPointerDown={(e) => rowDrag.start(task, e)}><GripVertical size={14} /></span>}
          <button type="button" onClick={() => onSelect(task.id)} title={task.title} tabIndex={-1} aria-hidden="true">
            <span>{task.title}</span>
            {waiting > 0 && <Hourglass size={12} aria-hidden="true" />}
          </button>
        </div>
        <div className="gantt__track">
          <button
            type="button" className={`gantt__bar gantt__bar--${state} ${draggable ? 'gantt__bar--draggable' : ''} ${barDrag.preview?.id === task.id ? 'gantt__bar--moving' : ''}`}
            style={{ left: position.left, width: Math.max(position.width - 2, 6) }} aria-label={label} title={`${task.title} · ${dates(live.from, live.to)}`}
            onPointerDown={draggable ? (e) => barDrag.start(item, e) : undefined}
            onClick={() => { if (!barDrag.wasDragged()) onSelect(task.id) }}
          />
        </div>
      </li>
    )
  }

  return (
    <div className={`gantt gantt--${zoom} ${fill ? 'gantt--fill' : ''}`} style={{ '--names': `${nameWidth}px` }}>
      <div className="gantt__tools">
        <div className="segmented" role="group" aria-label="Chart zoom">
          {[['day', 'Day'], ['week', 'Week'], ...(phone ? [] : [['all', 'All']])].map(([id, text]) => <button type="button" key={id} aria-pressed={zoom === id} onClick={() => setZoom(id)}>{text}</button>)}
        </div>
        <div className="gantt__move" role="group" aria-label="Move along the chart">
          <button className="ws-icon-button" type="button" aria-label="Earlier" onClick={() => step(-1)}><ChevronLeft size={18} aria-hidden="true" /></button>
          <button className="button button--small button--secondary" type="button" onClick={() => scrollTo(DEMO_TODAY, 'smooth')}>Today</button>
          <button className="ws-icon-button" type="button" aria-label="Later" onClick={() => step(1)}><ChevronRight size={18} aria-hidden="true" /></button>
        </div>
        {done > 0 && done < tasks.length && <label className="filter-check"><input type="checkbox" checked={showDone} onChange={(e) => setShowDone(e.target.checked)} /> Show {done} done</label>}
        <details className="gantt__key">
          <summary className="button button--small button--quiet">Key</summary>
          <div>
            <ul>{KEY.map(([name, text]) => <li key={name}><i className={name} aria-hidden="true" />{text}</li>)}<li><Hourglass size={14} aria-hidden="true" />Waiting on another task</li></ul>
            {!readOnly && <p>With a mouse: drag a bar to move it, pull an end to change one date, or drag ⠿ onto a milestone. Press Esc to cancel. The task panel changes the same things.</p>}
          </div>
        </details>
      </div>

      <div className="gantt__scroll" ref={scroller} tabIndex={0} role="region" aria-label={`Chart of ${project.name}. Scroll sideways to move through time.`} onPointerDown={pan}>
        <div className="gantt__canvas" style={{ width: nameWidth + range.days * dayWidth }}>
          <div className="gantt__head" aria-hidden="true">
            <div className="gantt__name gantt__corner">Task</div>
            <div className="gantt__dates">
              <div className="gantt__months">{monthSegments(days).map((s) => <span key={s.month} style={{ width: s.length * dayWidth }}><b>{s.length * dayWidth > 90 ? monthName(s.month) : s.length * dayWidth > 28 ? monthName(s.month).slice(0, 3) : ''}</b></span>)}</div>
              {zoom !== 'all' && (
                <div className="gantt__days">{days.map((d) => (zoom === 'day'
                  ? <span key={d} style={{ width: dayWidth }} className={d === DEMO_TODAY ? 'is-today' : [0, 6].includes(weekday(d)) ? 'is-weekend' : ''}>{Number(d.slice(8))}</span>
                  : weekday(d) === 1 ? <span key={d} style={{ width: dayWidth * 7 }}>{Number(d.slice(8))}</span> : null))}</div>
              )}
            </div>
          </div>
          <div className="gantt__body">
            <div className="gantt__back" aria-hidden="true">
              {zoom === 'day' && days.map((d, i) => ([0, 6].includes(weekday(d)) ? <i key={d} className="gantt__weekend" style={{ left: i * dayWidth, width: dayWidth }} /> : null))}
              {days.map((d, i) => (weekday(d) === 1 && zoom !== 'all' ? <i key={`w${d}`} className="gantt__week" style={{ left: i * dayWidth }} /> : null))}
              {project.end && project.end >= days[0] && project.end <= days[days.length - 1] && <i className="gantt__end" style={{ left: offset(project.end) + dayWidth }} />}
              <i className="gantt__today" style={{ left: offset(DEMO_TODAY) + dayWidth / 2 }} />
            </div>
            <ul className="gantt__rows">
              {groups.map((group) => {
                const m = group.milestone
                const progress = m ? milestoneProgress(m.id) : null
                const position = m ? barPosition(m.start <= m.due ? m.start : m.due, m.due, range.start, dayWidth) : null
                return [
                  <li className={`gantt__row gantt__row--group ${rowDrag.drag?.target === group.id ? 'gantt__row--target' : ''}`} key={`g-${group.id}`} data-group={group.id}>
                    <div className="gantt__name">
                      {m ? <button type="button" onClick={() => onSelect(m.id)} title={m.title} aria-label={`Milestone ${m.title}, ${milestoneState(m)}, ${progress.done} of ${progress.total} tasks done, due ${formatDate(m.due)}`}><FlagIcon size={13} aria-hidden="true" /><span>{m.title}</span><small>{progress.total ? `${progress.done}/${progress.total}` : 'No tasks'}</small></button>
                        : <span className="gantt__none">No milestone</span>}
                    </div>
                    <div className="gantt__track">
                      {m && (
                        <span className={`gantt__milestone gantt__milestone--${milestoneState(m).toLowerCase()}`} style={{ left: position.left, width: position.width }} aria-hidden="true">
                          <i style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} /><b />
                        </span>
                      )}
                    </div>
                  </li>,
                  ...group.tasks.map(taskRow),
                ]
              })}
            </ul>
          </div>
        </div>
      </div>

      {!items.length && !milestones.length && <p className="muted">Give a task a due date to see it on the chart.</p>}
      {undated.length > 0 && (
        <div className="gantt__undated">
          <h3>No date</h3>
          <ul className="chip-list">{undated.map((t) => <li key={t.id}><button type="button" className="chip" onClick={() => onSelect(t.id)}><span>{t.title}</span></button></li>)}</ul>
        </div>
      )}
      {barDrag.preview && <span className="gantt__float" style={{ left: barDrag.preview.x, top: barDrag.preview.y }} role="status">{dates(barDrag.preview.from, barDrag.preview.to)}</span>}
      {rowDrag.drag && <span className="gantt__float" style={{ left: rowDrag.drag.x, top: rowDrag.drag.y }} aria-hidden="true">{rowDrag.drag.task.title}</span>}
    </div>
  )
}
