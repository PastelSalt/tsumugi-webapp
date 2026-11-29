// Placeholder fixtures for the individual workspace (PLAN-A-04 Revision 3).
// One person owns everything: there are no users, assignees, owners, roles, or access states.
// Records carry explicit IDs and relationships; counts, progress, and statuses are derived in selectors.

export const workspace = { id: 'ws-me', type: 'individual', owner: 'Demo user' }

export const projects = [
  {
    id: 'project-garden', name: 'Project Garden', category: 'Creative', kind: 'creative', status: 'Active', tone: 'pink',
    tags: ['visual novel', 'writing'], description: 'A story-led creative production workspace for a visual novel.',
    objective: 'Ship a welcoming first chapter that holds together as a story and as a product.',
    start: '2026-09-01', end: '2027-02-28', updatedAt: '2026-11-12', lastOpenedAt: '2026-11-12T09:10:00',
    phases: ['Concept', 'Outline', 'Chapter one', 'Review', 'Release'], phaseIndex: 2,
  },
  {
    id: 'tsumugi-api', name: 'Tsumugi API', category: 'Software', kind: 'software', status: 'Planning', tone: 'blue',
    tags: ['backend', 'auth'], description: 'Service layer for projects, requirements, and traceability.',
    objective: 'Define a secure, well-specified API that the workspace can rely on.',
    start: '2026-10-15', end: '2027-03-31', updatedAt: '2026-11-11', lastOpenedAt: '2026-11-11T16:40:00',
    phases: ['Discovery', 'Design', 'Build', 'Test', 'Ship'], phaseIndex: 1,
  },
  {
    id: 'color-and-memory', name: 'Color & Memory', category: 'Research', kind: 'research', status: 'On hold', tone: 'lilac',
    tags: ['interviews', 'color'], description: 'A study of how color shapes recalled memories.',
    objective: 'Collect and analyze interviews to answer one clear research question.',
    start: '2026-08-20', end: '2027-01-15', updatedAt: '2026-11-05', lastOpenedAt: '2026-11-03T14:00:00',
    phases: ['Question', 'Method', 'Collection', 'Analysis', 'Report'], phaseIndex: 2,
  },
  {
    id: 'atlas-zine', name: 'Atlas Zine', category: 'Creative', kind: 'creative', status: 'Done', tone: 'yellow',
    tags: ['print', 'zine'], description: 'A small-run printed zine of map illustrations.',
    objective: 'Print and distribute a first edition.',
    start: '2026-06-01', end: '2026-09-30', updatedAt: '2026-10-01', lastOpenedAt: '2026-10-02T10:00:00',
    phases: ['Concept', 'Layout', 'Proof', 'Print', 'Distribution'], phaseIndex: 4,
  },
  {
    id: 'sketchbook-sprint', name: 'Sketchbook Sprint', category: 'Multimedia', kind: 'multimedia', status: 'Planning', tone: 'green',
    tags: ['drawing'], description: 'A rough plan for a month of daily sketches.',
    objective: 'Decide whether this is worth planning in detail.',
    start: '2026-12-01', end: '2026-12-31', updatedAt: '2026-11-10', lastOpenedAt: '2026-11-10T20:00:00',
    phases: ['Brief', 'Production'], phaseIndex: 0,
  },
  {
    id: 'field-notes-2025', name: 'Field Notes 2025', category: 'Research', kind: 'research', status: 'Done', tone: 'lilac', archived: true,
    tags: ['archive'], description: 'Notes from last year’s field work, kept for reference.',
    objective: 'Preserve the record of the 2025 season.',
    start: '2025-03-01', end: '2025-11-30', updatedAt: '2026-06-30', lastOpenedAt: '2026-06-30T09:00:00', archivedAt: '2026-06-30',
    phases: ['Collect', 'Review', 'Archive'], phaseIndex: 2,
  },
]

export const milestones = [
  { id: 'm1', projectId: 'project-garden', title: 'Chapter one review', description: 'Review the opening chapter against the style guide.', start: '2026-10-20', due: '2026-11-13', phase: 2, afterId: null },
  { id: 'm2', projectId: 'project-garden', title: 'Outline locked', description: 'Freeze the story outline for chapters one to three.', start: '2026-09-15', due: '2026-10-15', phase: 1, done: true, afterId: null },
  { id: 'm3', projectId: 'project-garden', title: 'Character bible', description: 'Finish profiles and reference art for the main cast.', start: '2026-11-01', due: '2026-11-10', phase: 2, afterId: 'm2' },
  { id: 'm4', projectId: 'project-garden', title: 'Chapter two draft', description: 'First full draft of chapter two.', start: '2026-11-16', due: '2026-12-18', phase: 3, afterId: 'm1' },
  { id: 'm5', projectId: 'tsumugi-api', title: 'Auth flow map', description: 'Document every sign-in and recovery state.', start: '2026-11-05', due: '2026-11-19', phase: 1, blocked: true, afterId: null },
  { id: 'm6', projectId: 'tsumugi-api', title: 'API schema v1', description: 'First reviewed schema for projects and requirements.', start: '2026-11-20', due: '2026-12-15', phase: 2, afterId: 'm5' },
  { id: 'm7', projectId: 'color-and-memory', title: 'Interview protocol', description: 'Final protocol and consent process.', start: '2026-09-20', due: '2026-10-30', phase: 1, done: true, afterId: null },
  { id: 'm8', projectId: 'color-and-memory', title: 'Data collection wave 1', description: 'Run the first round of participant sessions.', start: '2026-11-01', due: '2026-11-30', phase: 2, afterId: 'm7' },
  { id: 'm9', projectId: 'atlas-zine', title: 'Print run', description: 'Send final files to the printer and receive copies.', start: '2026-08-01', due: '2026-09-30', phase: 3, done: true, afterId: null },
]

const sub = (...items) => items.map(([text, done]) => ({ text, done }))
const upd = (id, at, body) => ({ id, at, body })
const task = (id, projectId, milestoneId, title, notes, status, priority, due, extra = {}) => ({
  id, projectId, milestoneId, title, notes, status, priority, due, start: null, blocked: false, subtasks: [], prerequisiteIds: [], updates: [], link: '', requirementIds: [], changeIds: [], ...extra,
})

export const tasks = [
  task('t1', 'project-garden', 'm1', 'Review opening scene notes', 'Read the chapter one notes and confirm tone before the review.', 'Doing', 'high', '2026-11-12', { start: '2026-11-09', link: 'https://github.com/PastelSalt/tsumugi-webapp', updates: [upd('u2', '2026-11-11T18:05:00', 'Two tone issues left in scene two.'), upd('u1', '2026-11-09T09:30:00', 'Started reading the notes.')], subtasks: sub(['Read the notes', true], ['Mark tone issues', false]), requirementIds: ['REQ-001'], changeIds: ['r3'] }),
  task('t2', 'project-garden', 'm1', 'Reconcile character names', 'Check every name against the character bible.', 'To do', 'high', '2026-11-13', { start: '2026-11-12', prerequisiteIds: ['t3'], requirementIds: ['REQ-002'] }),
  task('t3', 'project-garden', 'm3', 'Write character profiles', 'One page per main character: voice, goals, relationships.', 'Doing', 'high', '2026-11-09', { start: '2026-11-02', subtasks: sub(['Protagonist', true], ['Rival', true], ['Mentor', false], ['Villain', false]), requirementIds: ['REQ-002'] }),
  task('t4', 'project-garden', 'm3', 'Collect reference art', 'Gather mood references for each character.', 'Doing', 'normal', '2026-11-11', { start: '2026-11-05' }),
  task('t5', 'project-garden', 'm4', 'Outline chapter two beats', 'List the main story beats for chapter two.', 'To do', 'normal', null),
  task('t6', 'project-garden', 'm2', 'Lock outline v2', 'Final read-through and sign-off of the outline.', 'Done', 'high', '2026-10-15', { start: '2026-10-05', requirementIds: ['REQ-004'], changeIds: ['r8'] }),
  task('t14', 'project-garden', 'm1', 'Proof chapter one dialogue', 'Read dialogue aloud and fix awkward lines.', 'To do', 'normal', '2026-11-18', { start: '2026-11-13', prerequisiteIds: ['t1', 't2'], requirementIds: ['REQ-001'], changeIds: ['r2'] }),
  task('t7', 'tsumugi-api', 'm5', 'Map sign-in states', 'Draw every state from first visit to recovery. Waiting on the session decision.', 'Doing', 'high', '2026-11-16', { start: '2026-11-06', blocked: true, subtasks: sub(['List states', true], ['Draw diagram', false]), requirementIds: ['REQ-005'] }),
  task('t8', 'tsumugi-api', 'm5', 'Choose session strategy', 'Compare cookie and token sessions and write a recommendation.', 'To do', 'high', '2026-11-14', { start: '2026-11-09', requirementIds: ['REQ-005'], changeIds: ['r4'] }),
  task('t10', 'tsumugi-api', 'm5', 'Write auth threat notes', 'List the main threats and mitigations for sign-in.', 'Doing', 'normal', '2026-11-18', { start: '2026-11-10', prerequisiteIds: ['t8'], requirementIds: ['REQ-005'], changeIds: ['r7'] }),
  task('t9', 'tsumugi-api', 'm6', 'Draft schema for projects', 'Fields and relationships for the projects collection.', 'To do', 'normal', '2026-11-25', { start: '2026-11-20', prerequisiteIds: ['t8'], requirementIds: ['REQ-007'] }),
  task('t11', 'color-and-memory', 'm8', 'Schedule participant sessions', 'Book twelve sessions across three weeks.', 'Doing', 'normal', '2026-11-20', { start: '2026-11-02', subtasks: sub(['Send invitations', true], ['Confirm rooms', false]), requirementIds: ['REQ-008'] }),
  task('t12', 'color-and-memory', 'm8', 'Prepare consent forms', 'Finalize and print consent forms.', 'Done', 'normal', '2026-11-05', { start: '2026-11-01', requirementIds: ['REQ-008'] }),
  task('t13', 'color-and-memory', 'm8', 'Transcribe first interviews', 'Waiting on a secure storage decision.', 'To do', 'normal', '2026-11-22', { start: '2026-11-16', prerequisiteIds: ['t11'], blocked: true, requirementIds: ['REQ-009'], changeIds: ['r5'] }),
  task('t15', 'atlas-zine', 'm9', 'Archive print files', 'Store final print-ready files.', 'Done', 'normal', '2026-10-01', { start: '2026-09-20' }),
]

const crit = (...items) => items.map(([text, met]) => ({ text, met }))
const req = (id, projectId, title, type, status, verified, milestoneId, description, acceptance) => ({ id, projectId, title, type, status, verified, milestoneId, description, acceptance })

export const requirements = [
  req('REQ-001', 'project-garden', 'Opening scene sets the tone', 'Functional', 'Open', false, 'm1', 'The first scene must establish mood, setting, and the main character within one page.', crit(['Tone matches the style guide', true], ['Scene is under 600 words', false], ['Sign-off recorded', false])),
  req('REQ-002', 'project-garden', 'Characters keep consistent names', 'Functional', 'Open', false, 'm3', 'Every named character uses the spelling in the character bible.', crit(['No spelling conflicts across chapters', false], ['Bible lists every named character', false])),
  req('REQ-003', 'project-garden', 'Script exports to PDF in under 10 seconds', 'Non-functional', 'Open', false, 'm4', 'Exporting the full script to PDF must feel immediate.', []),
  req('REQ-004', 'project-garden', 'Style guide approved', 'Functional', 'Met', true, 'm2', 'The style guide is reviewed and approved.', crit(['Reviewed', true], ['Approved', true])),
  req('REQ-005', 'tsumugi-api', 'Users can sign in with email', 'Functional', 'Open', false, 'm5', 'A returning user can sign in with an email address and password.', crit(['All sign-in states are documented', false], ['Session strategy is chosen', false], ['Threats are reviewed', false])),
  req('REQ-006', 'tsumugi-api', 'Auth responses under 300 ms', 'Non-functional', 'Open', false, 'm6', 'Authentication endpoints respond quickly under normal load.', crit(['Measured at the 95th percentile', false])),
  req('REQ-007', 'tsumugi-api', 'Projects store their metadata', 'Functional', 'Open', false, 'm6', 'Every project record stores its descriptive metadata.', crit(['Metadata fields are documented', false])),
  req('REQ-008', 'color-and-memory', 'Consent recorded for each participant', 'Functional', 'Met', true, 'm8', 'Each participant gives written consent before a session.', crit(['Form signed before the session', true], ['Forms stored securely', true])),
  req('REQ-009', 'color-and-memory', 'Transcripts stored securely', 'Non-functional', 'Open', false, 'm8', 'Interview transcripts are stored with access limited to you.', crit(['Storage location approved', false])),
]

const note = (id, projectId, title, updatedAt, body, extra = {}) => ({ id, projectId, title, body, tags: [], pinned: false, revision: 1, createdAt: updatedAt, updatedAt, editedAt: `${updatedAt}T09:00:00`, ...extra })

export const notes = [
  note('n-brief', 'project-garden', 'Opening brief', '2026-11-12', '## Overview\nThe opening chapter introduces the world and its main character. It must feel welcoming without explaining everything.\n\n## Goals\n- Establish tone and setting in the first page\n- Introduce the protagonist through action\n- End on a **clear hook** into chapter two\n\n## Open questions\n1. Should the narrator be named?\n2. How much backstory belongs in the first scene?\n\n> Review date: 13 November.', { tags: ['brief'], pinned: true }),
  note('n-ideas', null, 'Ideas for later', '2026-11-11', '- A short story about the garden gate\n- Try a two-color palette\n- Reading: https://developer.mozilla.org/', { tags: ['ideas'] }),
  note('n-script', 'project-garden', 'Chapter one script', '2026-11-10', '## Scene one\nThe garden gate is open. Someone has been here before.\n\n## Scene two\nA quiet conversation that sets the tone.', { tags: ['script'] }),
  note('n-auth', 'tsumugi-api', 'Auth design notes', '2026-11-11', '## Decision\nUse server-side sessions with secure cookies.\n\n## Why\n- Simple revocation\n- No tokens stored in the browser\n\n## Alternatives\n1. Short-lived tokens with refresh\n2. Third-party sign-in only', { tags: ['decision'] }),
  note('n-schema', 'tsumugi-api', 'API schema outline', '2026-11-08', '## Collections\n- projects\n- milestones\n- tasks\n- requirements\n\n## Relationships\nEvery record stores its project ID.', { tags: ['spec'] }),
  note('n-week', null, 'This week', '2026-11-09', '- Call the printer on Friday\n- Back up the sketchbook\n- Rest on Sunday'),
  note('n-interview', 'color-and-memory', 'Interview protocol', '2026-10-30', '## Before the session\n1. Confirm consent\n2. Explain that the session is recorded\n\n## Questions\n- What color do you remember from that day?\n- What did it feel like?', { tags: ['research'] }),
  note('n-style', 'project-garden', 'Style guide', '2026-10-15', '## Voice\nWarm, concrete, and a little playful. Prefer short sentences.\n\n## Visual rules\n- Solid colors, no gradients\n- One accent color per scene\n\n## Naming\nUse the spelling in the character bible.', { tags: ['style'] }),
]

const change = (id, projectId, at, summary, recordType, recordId, reviewed, extra = {}) => ({ id, projectId, at, summary, recordType, recordId, reviewed, requirementIds: [], taskIds: [], ...extra })

export const changes = [
  change('r1', 'project-garden', '2026-11-12T10:42:00', 'Rewrote what the opening scene must do', 'Requirement', 'REQ-001', false, { requirementIds: ['REQ-001'], taskIds: ['t1'] }),
  change('r2', 'project-garden', '2026-11-12T09:15:00', 'Added a dialogue proofing task', 'Task', 't14', false, { requirementIds: ['REQ-001'], taskIds: ['t14'] }),
  change('r3', 'project-garden', '2026-11-11T18:05:00', 'Added a progress update to “Review opening scene notes”', 'Task', 't1', true, { taskIds: ['t1'] }),
  change('r4', 'tsumugi-api', '2026-11-11T11:05:00', 'Started “Choose session strategy” again', 'Task', 't8', false, { requirementIds: ['REQ-005'], taskIds: ['t8'] }),
  change('r5', 'color-and-memory', '2026-11-10T14:20:00', 'Marked transcript storage as not yet verified', 'Requirement', 'REQ-009', false, { requirementIds: ['REQ-009'], taskIds: ['t13'] }),
  change('r6', 'project-garden', '2026-11-09T09:00:00', 'Updated the milestone “Character bible”', 'Milestone', 'm3', true),
  change('r7', 'tsumugi-api', '2026-11-06T17:45:00', 'Added the task “Write auth threat notes”', 'Task', 't10', true, { requirementIds: ['REQ-005'], taskIds: ['t10'] }),
  change('r8', 'project-garden', '2026-10-28T10:10:00', 'Marked the outline as locked', 'Milestone', 'm2', true, { requirementIds: ['REQ-004'], taskIds: ['t6'] }),
  change('r9', 'color-and-memory', '2026-10-20T13:00:00', 'Marked “Prepare consent forms” done', 'Task', 't12', false, { taskIds: ['t12'] }),
]
