// A project's task list as CSV, for the demo. Signed in, the server makes the same file.

// A spreadsheet treats a cell starting with one of these as a formula, so it is quoted with a leading apostrophe.
export const cell = (value) => {
  const text = String(value ?? '')
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

export function tasksCsv(tasks, milestones) {
  const milestone = new Map(milestones.map((m) => [m.id, m.title]))
  const title = new Map(tasks.map((t) => [t.id, t.title]))
  const rows = [
    ['Title', 'Status', 'Priority', 'Blocked', 'Start', 'Due', 'Milestone', 'Waits on', 'Link', 'Notes'],
    ...tasks.map((t) => [t.title, t.status, t.priority, t.blocked ? 'Yes' : 'No', t.start, t.due, milestone.get(t.milestoneId), (t.prerequisiteIds ?? []).map((id) => title.get(id)).filter(Boolean).join('; '), t.link, t.notes]),
  ]
  const byteOrderMark = String.fromCharCode(0xfeff) // lets spreadsheet apps read the file as UTF-8
  return `${byteOrderMark}${rows.map((r) => r.map(cell).join(',')).join('\r\n')}\r\n`
}
