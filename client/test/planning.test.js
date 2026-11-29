// Date math and task rules behind the chart, month view, and task panel. Run with `npm test` (Node's test runner).
import test from 'node:test'
import assert from 'node:assert/strict'
import { barPosition, barState, chartItems, dragModeAt, draggedDates, ganttRange, groupByMilestone, monthSegments, openingDate, rangeDates, weekday } from '../src/pages/workspace/data/gantt.js'
import { dependsOn, fitDates, pastEnd, pickable, waitingOn } from '../src/pages/workspace/data/plan.js'
import { nextDeadlines, openingDay, weekAhead } from '../src/pages/workspace/data/deadlines.js'
import { cell, tasksCsv } from '../src/pages/workspace/data/csv.js'

const task = (id, due, extra = {}) => ({ id, title: id, projectId: 'p', milestoneId: null, status: 'To do', priority: 'normal', start: null, due, blocked: false, prerequisiteIds: [], notes: '', link: '', ...extra })
const TODAY = '2026-11-12'

test('a bar runs from the start to the due date, or covers the due day alone', () => {
  const items = chartItems([task('a', '2026-11-20', { start: '2026-11-18' }), task('b', '2026-11-15'), task('c', null), task('d', '2026-11-10', { start: '2026-11-30' })])
  assert.deepEqual(items.map((i) => [i.task.id, i.from, i.to]), [['a', '2026-11-18', '2026-11-20'], ['b', '2026-11-15', '2026-11-15'], ['d', '2026-11-10', '2026-11-10']])
  assert.deepEqual(barPosition('2026-11-18', '2026-11-20', '2026-11-16', 10), { left: 20, width: 30 })
})

test('the range holds all the work, today, and the project end, in whole weeks except by day', () => {
  const items = chartItems([task('a', '2026-12-01', { start: '2026-11-20' })])
  const day = ganttRange(items, TODAY, 'day', '2027-01-15')
  const dates = rangeDates(day)
  assert.ok(dates.includes(TODAY) && dates.includes('2026-11-20') && dates.includes('2027-01-15'))
  const week = ganttRange(items, TODAY, 'week')
  assert.equal(weekday(week.start), 1)
  assert.equal(week.days % 7, 0)
  assert.ok(ganttRange([], TODAY, 'all').days >= 14)
  assert.deepEqual(monthSegments(['2026-11-29', '2026-11-30', '2026-12-01']), [{ month: '2026-11', length: 2 }, { month: '2026-12', length: 1 }])
})

test('the chart opens on today unless all the work is elsewhere', () => {
  assert.equal(openingDate([], TODAY), TODAY)
  assert.equal(openingDate([{ from: '2026-11-01', to: '2026-11-20' }], TODAY), TODAY)
  assert.equal(openingDate([{ from: '2026-09-01', to: '2026-09-20' }], TODAY), '2026-09-01')
  assert.equal(openingDate([{ from: '2027-02-01', to: '2027-02-20' }], TODAY), '2027-02-01')
})

test('dragging moves or resizes a bar inside the chart, and the start never passes the end', () => {
  const range = { start: '2026-11-01', days: 30 }
  const bar = { from: '2026-11-10', to: '2026-11-14' }
  assert.deepEqual(draggedDates(bar, 'move', 3, range), { from: '2026-11-13', to: '2026-11-17' })
  assert.deepEqual(draggedDates(bar, 'move', -100, range), { from: '2026-11-01', to: '2026-11-05' })
  assert.deepEqual(draggedDates(bar, 'move', 100, range), { from: '2026-11-26', to: '2026-11-30' })
  assert.deepEqual(draggedDates(bar, 'start', 20, range), { from: '2026-11-14', to: '2026-11-14' })
  assert.deepEqual(draggedDates(bar, 'end', -20, range), { from: '2026-11-10', to: '2026-11-10' })
  assert.equal(dragModeAt(3, 100), 'start')
  assert.equal(dragModeAt(97, 100), 'end')
  assert.equal(dragModeAt(50, 100), 'move')
  assert.equal(dragModeAt(3, 20), 'move')
})

test('rows group by milestone due date with the rest last, and bars are marked', () => {
  const milestones = [{ id: 'late', title: 'Late', due: '2026-12-01' }, { id: 'soon', title: 'Soon', due: '2026-11-15' }]
  const groups = groupByMilestone(milestones, [task('x', '2026-11-14', { milestoneId: 'soon' }), task('y', null, { milestoneId: 'gone' }), task('z', '2026-11-13')])
  assert.deepEqual(groups.map((g) => [g.id, g.tasks.map((t) => t.id)]), [['soon', ['x']], ['late', []], ['none', ['z', 'y']]])
  assert.equal(barState(task('a', '2026-11-11'), TODAY), 'overdue')
  assert.equal(barState(task('a', '2026-11-14'), TODAY), 'soon')
  assert.equal(barState(task('a', '2026-11-15'), TODAY), 'open')
  assert.equal(barState(task('a', '2026-11-01', { status: 'Done' }), TODAY), 'done')
})

test('rescheduling before the start brings the start along', () => {
  const t = task('a', '2026-11-20', { start: '2026-11-18' })
  assert.deepEqual(fitDates(t, { due: '2026-11-13' }), { due: '2026-11-13', start: '2026-11-13' })
  assert.deepEqual(fitDates(t, { due: '2026-11-25' }), { due: '2026-11-25' })
  assert.deepEqual(fitDates(t, { due: null }), { due: null })
  assert.deepEqual(fitDates(t, { due: '2026-11-13', start: '2026-11-01' }), { due: '2026-11-13', start: '2026-11-01' })
})

test('only tasks that would not make a loop are offered to wait on', () => {
  const tasks = [task('a', null, { prerequisiteIds: ['b'] }), task('b', null, { prerequisiteIds: ['c'] }), task('c', null), task('d', null, { status: 'Done' }), task('e', null, { projectId: 'other' })]
  assert.equal(dependsOn(tasks, 'a', 'c'), true)
  assert.deepEqual(pickable(tasks[2], tasks).map((t) => t.id), ['d'])
  assert.deepEqual(pickable(tasks[0], tasks).map((t) => t.id), ['c', 'd'])
  assert.deepEqual(waitingOn(task('x', null, { prerequisiteIds: ['c', 'd', 'gone'] }), tasks).map((t) => t.id), ['c'])
  assert.deepEqual(pastEnd({ id: 'p', end: '2026-11-30' }, [task('l', '2026-12-01'), task('ok', '2026-11-30'), task('done', '2027-01-01', { status: 'Done' })]).map((t) => t.id), ['l'])
})

test('next deadlines, the opening day, and the week ahead count only open work from today', () => {
  const tasks = [task('past', '2026-11-01'), task('b', '2026-11-18'), task('a', '2026-11-13'), task('done', '2026-11-12', { status: 'Done' })]
  const milestones = [{ id: 'm', title: 'M', due: '2026-11-13', done: false }]
  assert.deepEqual(nextDeadlines(tasks, milestones, TODAY, 2).map((i) => i.record.id), ['a', 'm'])
  assert.equal(openingDay(tasks, milestones, TODAY), '2026-11-13')
  assert.equal(openingDay([], [], TODAY), TODAY)
  const week = weekAhead(tasks, milestones, TODAY)
  assert.deepEqual(week.map((d) => d.count), [0, 2, 0, 0, 0, 0, 1])
  assert.equal(week[6].date, '2026-11-18')
})

test('the exported task list cannot run spreadsheet formulas', () => {
  assert.equal(cell('=1+1'), "'=1+1")
  assert.equal(cell('say "hi", now'), '"say ""hi"", now"')
  assert.equal(cell(null), '')
  const csv = tasksCsv([task('a', '2026-11-20', { title: '@cmd' }), task('b', null, { prerequisiteIds: ['a'] })], [])
  assert.equal(csv.charCodeAt(0), 0xfeff)
  assert.ok(csv.includes("'@cmd,To do,normal,No,,2026-11-20"))
  assert.ok(csv.includes("b,To do,normal,No,,,,'@cmd"))
})
