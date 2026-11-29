// What is coming up, for the month view and Home.
import { addDays } from './format.js'

const open = (tasks, milestones) => [
  ...tasks.filter((t) => t.status !== 'Done' && t.due).map((record) => ({ kind: 'task', record, due: record.due })),
  ...milestones.filter((m) => !m.done).map((record) => ({ kind: 'milestone', record, due: record.due })),
]

/** The next deadlines from today on, soonest first. */
export const nextDeadlines = (tasks, milestones, today, count = 5) => open(tasks, milestones)
  .filter((item) => item.due >= today)
  .sort((a, b) => a.due.localeCompare(b.due) || a.record.title.localeCompare(b.record.title))
  .slice(0, count)

/** The day a month view opens on: the next deadline, or today when there is none ahead. */
export const openingDay = (tasks, milestones, today) => nextDeadlines(tasks, milestones, today, 1)[0]?.due ?? today

/** Seven days from today, each with how much is due on it. */
export const weekAhead = (tasks, milestones, today) => Array.from({ length: 7 }, (_, i) => {
  const date = addDays(i, today)
  return { date, count: open(tasks, milestones).filter((item) => item.due === date).length }
})
