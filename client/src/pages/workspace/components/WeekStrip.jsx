import { data } from '../data/store'
import { weekAhead } from '../data/deadlines'
import { activeProjects } from '../data/selectors'
import { DEMO_TODAY, formatDate, plural } from '../data/format'
import '../../../styles/gantt.css'

/** The next seven days on Home. Each opens that day in the calendar. */
export default function WeekStrip() {
  const live = new Set(activeProjects().map((p) => p.id))
  const mine = (list) => list.filter((item) => live.has(item.projectId))
  const days = weekAhead(mine(data().tasks), mine(data().milestones), DEMO_TODAY)
  return (
    <nav aria-label="The next seven days">
      <ul className="week-strip">
        {days.map(({ date, count }) => {
          const day = new Date(`${date}T00:00:00`)
          return (
            <li key={date}>
              <a href={`/tasks?view=calendar&month=${date.slice(0, 7)}&day=${date}`} aria-current={date === DEMO_TODAY ? 'date' : undefined} aria-label={`${formatDate(date)}: ${count ? plural(count, 'deadline') : 'nothing due'}`}>
                <small>{day.toLocaleDateString('en-GB', { weekday: 'short' })}</small>
                <strong>{day.getDate()}</strong>
                <span data-empty={count === 0}>{count || 0}</span>
              </a>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
