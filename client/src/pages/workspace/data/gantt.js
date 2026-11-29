// Date-to-position math for the chart, kept apart from drawing so it can be tested.
// Adapted from the owner's Resync project.
import { addDays, daysBetween } from './format.js'

/** Pixels per day. 'all' fits the whole project to the width instead. */
export const DAY_WIDTH = { day: 40, week: 18 }
const LEAD_DAYS = 7
const TRAIL_DAYS = 14
const MIN_DAYS = 42

export const weekday = (iso) => new Date(`${iso}T00:00:00`).getDay()

/** What the chart draws: every task with a due date, as a bar from its start (or due) to its due date. */
export const chartItems = (tasks) => tasks.filter((t) => t.due).map((task) => ({ task, from: task.start && task.start <= task.due ? task.start : task.due, to: task.due }))

export function ganttRange(items, today, zoom, endDate = null) {
  const starts = items.map((i) => i.from).sort()
  // The project's end date is part of the range, so that its line can be reached.
  const ends = [...items.map((i) => i.to), ...(endDate ? [endDate] : [])].sort()
  const whole = zoom === 'all'
  const lead = whole ? 3 : LEAD_DAYS
  const trail = whole ? 3 : TRAIL_DAYS
  let start = addDays(-lead, starts[0] ?? today)
  let end = addDays(trail, ends[ends.length - 1] ?? today)
  if (today < start) start = addDays(-lead, today)
  if (today > end) end = addDays(trail, today)
  // Everything but the day view starts on a Monday and shows whole weeks.
  if (zoom !== 'day') start = addDays(-((weekday(start) + 6) % 7), start)
  const shortest = whole ? 14 : zoom === 'week' ? MIN_DAYS * 2 : MIN_DAYS
  let days = Math.max(daysBetween(start, end) + 1, shortest)
  if (zoom !== 'day') days = Math.ceil(days / 7) * 7
  return { start, days }
}

export const barPosition = (from, to, rangeStart, dayWidth) => ({ left: daysBetween(rangeStart, from) * dayWidth, width: (daysBetween(from, to) + 1) * dayWidth })

/** The date shown on opening: today, unless all the work is well before or after it. */
export function openingDate(items, today) {
  if (!items.length) return today
  const first = items.map((i) => i.from).sort()[0]
  const allPast = items.every((i) => i.to < addDays(-2, today))
  const allAhead = first > addDays(3, today)
  return allPast || allAhead ? first : today
}

/** How much of each end of a bar resizes it; narrower bars can only be moved. */
export const RESIZE_END = 8
export const MIN_RESIZE_WIDTH = 32

export function dragModeAt(x, width) {
  if (width < MIN_RESIZE_WIDTH) return 'move'
  if (x <= RESIZE_END) return 'start'
  return x >= width - RESIZE_END ? 'end' : 'move'
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

/** The dates after dragging by `days`. They stay inside the chart, and the start never passes the end. */
export function draggedDates({ from, to }, mode, days, range) {
  const toFirst = daysBetween(from, range.start)
  const toLast = daysBetween(to, addDays(range.days - 1, range.start))
  const length = daysBetween(from, to)
  if (mode === 'start') return { from: addDays(clamp(days, toFirst, length), from), to }
  if (mode === 'end') return { from, to: addDays(clamp(days, -length, toLast), to) }
  const shift = clamp(days, toFirst, toLast)
  return { from: addDays(shift, from), to: addDays(shift, to) }
}

export const rangeDates = (range) => Array.from({ length: range.days }, (_, i) => addDays(i, range.start))

/** Consecutive dates grouped by month, for the top line of the header. */
export function monthSegments(dates) {
  const segments = []
  for (const date of dates) {
    const month = date.slice(0, 7)
    const last = segments[segments.length - 1]
    if (last?.month === month) last.length += 1
    else segments.push({ month, length: 1 })
  }
  return segments
}

const byDates = (a, b) => (a.due || '9999').localeCompare(b.due || '9999') || (a.start || '9999').localeCompare(b.start || '9999') || a.title.localeCompare(b.title)

/** Tasks under their milestones (by due date), with those in no milestone last. */
export function groupByMilestone(milestones, tasks) {
  const known = new Set(milestones.map((m) => m.id))
  const groups = [...milestones].sort((a, b) => a.due.localeCompare(b.due) || a.title.localeCompare(b.title))
    .map((milestone) => ({ id: milestone.id, milestone, tasks: tasks.filter((t) => t.milestoneId === milestone.id).sort(byDates) }))
  groups.push({ id: 'none', milestone: null, tasks: tasks.filter((t) => !known.has(t.milestoneId)).sort(byDates) })
  return groups
}

/** How a bar is marked: done, otherwise overdue, otherwise due within two days. */
export function barState(task, today) {
  if (task.status === 'Done') return 'done'
  if (!task.due) return 'open'
  const days = daysBetween(today, task.due)
  return days < 0 ? 'overdue' : days <= 2 ? 'soon' : 'open'
}
