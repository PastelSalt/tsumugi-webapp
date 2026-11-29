# Tsumugi individual workspace guide

**Applies to:** the individual workspace (one person, no team features)
**Status:** written from the demo, which runs on sample data in your browser and saves and sends nothing. With an account the same screens save your own work.

> This guide is the single source for the in-app Help page. Edit this file and the Help page updates with it.

## 1. What the individual workspace is

The individual workspace is for one person working alone: a freelancer, a student, or anyone planning their own work. There are no teammates, assignees, roles, invitations, or sharing settings. Every project, task, and note belongs to you.

Tsumugi connects the *why* behind your work to the *what you made*. A project has an objective. The objective breaks into requirements (what must be true when you are done). Requirements are carried out by tasks, grouped under milestones. Notes keep the writing that goes with them, and every meaningful edit leaves a recorded change. Because these records are linked, you can always answer "why does this exist?" and "what did it turn into?".

### 1.1 What you can do today

- See what needs your attention today on **Home**.
- Add a task in a few seconds with **Quick add**.
- Plan and review work by day, week, or month in **Tasks** and its **Calendar** view.
- Organise work into **Projects**, each with phases, milestones, tasks, requirements, notes, and history, and see their tasks on a **chart** and a **month**.
- Write in **Notes**, your own notepad: a note can stand alone or belong to a project.
- Check progress, requirement coverage, and what is overdue in **Insights**.

### 1.2 What this demo does not do

- It does not save anything. Items you add last until you reload the page.
- You can change tasks and notes in this visit, and changes have an **Undo**. Other actions, such as editing a project or adding a requirement, open a **Preview** dialog that says what an account would do.
- It has no sync or notifications. Tsumugi does not accept image or file uploads at all, by choice: put the address of a file kept elsewhere in a note or a task link.

## 2. Getting around

### 2.1 The five destinations

The left rail (or the bottom bar on a phone) has five destinations:

- **Home:** today at a glance.
- **Projects:** everything you are working on.
- **Tasks:** every task across projects, with Today, Upcoming, Calendar, and All views.
- **Notes:** your notepad.
- **Insights:** three numbers that show where things stand.

Your account menu sits at the bottom of the left rail. On a phone it is the round button at the top right, and Insights is listed there because the bottom bar has room for only four destinations.

### 2.2 The top bar

- **Search or jump to:** opens the command palette (see 2.3).
- **Today chip:** the date the demo treats as today.
- **Due today and Overdue chips:** counts of open tasks. Select either to open Tasks.

### 2.3 The command palette

Press **Ctrl+K** (or **Cmd+K** on a Mac), or select the search box in the top bar.

- With nothing typed, you see recent items and common commands.
- Type to find a project, a note, or a page.
- Use the **Up** and **Down** arrow keys to move, **Enter** to open, and **Esc** to close.
- Commands include Quick add a task, New note, and New project.

### 2.4 Keyboard shortcuts

- **Q:** open Quick add (when you are not typing in a field). A single-key shortcut, so it can be turned off (see 12.1).
- **?:** show the list of shortcuts, with a search box. Also single-key.
- **Ctrl+K or Cmd+K:** open the command palette.
- **Ctrl+Z or Cmd+Z:** undo the last change (up to 20, this visit only).
- **Esc:** close a dialog, a menu, or a details panel.
- **Enter** in Quick add: add the task. The dialog stays open so you can add another.

### 2.5 The account menu

Select your name at the bottom of the left rail. The menu holds:

- **Account and preferences:** profile and preferences.
- **Keyboard shortcuts:** opens the list of shortcuts.
- **Developer tools:** shows or hides the developer bar (see 12.2).
- **Help:** opens this guide.
- **Legal:** Privacy Policy, Terms of Service, and Cookie and Local Storage policy.
- **Back to landing page** and **Leave demo.**

## 3. The building blocks

### 3.1 Records

- **Project:** a body of work with an objective, dates, a category, and phases.
- **Milestone:** a dated checkpoint inside a project. Milestones group tasks.
- **Task:** one thing to do. A task has a status, an optional due date, a priority, and may have subtasks.
- **Requirement:** something that must be true when the project is done, with acceptance criteria.
- **Note:** your own writing, with a title, text, tags, and optionally a project.
- **Change:** a recorded edit, such as a new task or a requirement marked met.

### 3.2 How records connect

- A requirement links to the tasks that carry it out.
- A task can link to a milestone, to requirements, and to changes, and can **wait on** other tasks of its project.
- A note can belong to one project.
- A change points at the record it changed.

Open any record and look at the **Why it exists** and **What it becomes** block. The first lists what is above the record (its project, milestone, and requirements). The second lists what follows from it (tasks and changes). Each item is a link.

### 3.3 Statuses

Tsumugi keeps the vocabulary small.

- **Task status:** To do, Doing, Done.
- **Project status:** Planning, Active, On hold, Done. Archived projects are hidden until you ask for them.
- **Milestone state:** Upcoming, Doing, Overdue, Done. This is worked out from dates and tasks, not set by hand.
- **Requirement:** Open or Met. A requirement can also be **Verified**.
- **Project health:** On track, or At risk when the project has an overdue task.

Some labels are flags that sit next to a status: **Blocked**, **High priority**, **Verified**, and **Reviewed**. Colour is never the only signal: every status also has an icon and a word.

### 3.4 Dates

Due dates show as plain words: Today, Tomorrow, In 3 days, or the date. Only overdue items and blocked tasks are coloured; Today is bold and later dates are quiet grey. Overdue items say how many days late they are. Hover over a date to see the exact day. In this demo, "today" is fixed at 12 November 2026 so the sample data always makes sense.

## 4. Home

Home answers: what needs me today, and what is coming?

- **The next seven days:** a strip with how much is due on each day. Select a day to see it in the Calendar.
- **Headline:** one sentence that states how things stand, for example "3 tasks need you" (shown in red when something is overdue), "2 tasks due today", or "You are all caught up". Under it, a line of figures: overdue, due today, and in progress. Select the headline to open Tasks.
- **Today:** overdue tasks, tasks due today, and tasks you are already doing. Select a task to open it in Tasks.
- **Up next:** tasks and milestones due in the next seven days.
- **Your projects:** your most recently opened projects with progress. Select **New project** to start one.
- **Changes this visit:** appears once you have changed a task; lists the latest changes with an **Undo last change** button.
- **Recent:** the last records you touched.

### 4.1 First run

When the workspace is empty, Home shows a short checklist of three optional steps: create a project, add a task, and write a note. Tick each off or ignore it. To see this state in the demo, add `?preview=empty` to the address or choose "Empty / first run" in the developer bar.

## 5. Quick add

Quick add creates a task in one line.

1. Press **Q**, select **Quick add** in the rail, or use the round **+** button in the phone bar.
2. Type the task. Details are picked up as you type and shown as chips under the field.
3. Press **Enter** to add it. A confirmation line appears and the field clears.
4. Press **Esc** to close.

### 5.1 Quick add shortcuts

- **#project:** puts the task in a project. Type part of its name, for example `#garden`.
- **Day words:** `today`, `tomorrow`, or a weekday such as `fri` set the due date. A weekday means the next one.
- **!** (or `!high`): marks the task as high priority.

Example: `Proof chapter one #garden fri !` creates "Proof chapter one" in Project Garden, due on the next Friday, as high priority.

If you do not name a project, the task goes to your first active project. Tasks added this way are marked **Session only**.

## 6. Tasks

Tasks is the one place to see all your work. It has four views, chosen from the tabs under the title.

### 6.1 Today

- Groups: **Overdue**, **Today**, and **In progress**. Each task is two lines: the title with its due date at the right, and a quiet line with the project, High priority, subtasks done, and Blocked.
- An **inline add** field at the top adds a task due today. Type and press Enter.

### 6.2 Upcoming

Open tasks and milestones due in the next 30 days, grouped by day.

### 6.3 Calendar

A month grid of your tasks and milestones. See section 7.

### 6.4 All

Every task in one list, with open tasks first and overdue tasks on top. Finished tasks are folded into a **Done** section you can expand. On Today, a task you finish stays visible in a **Done this visit** group so you can see where it went; Undo moves it back.

Use the **List / Board** switch to change layout. Board shows three columns: To do, Doing, and Done.

### 6.5 Searching and filtering

- Type in the search box to match task titles.
- Select **Filter** to narrow by project (and by status in the All view). The Filter button shows how many filters are active, and **Clear filters** resets them.
- Your view, filters, and selected task are kept in the address bar, so you can bookmark or share a link to exactly what you see.

### 6.6 Changing a task, and Undo

You can change a task without leaving the list:

- Select the **circle** at the left of a task to mark it done, and select it again to reopen it.
- Open the task panel for more: set the status (To do, Doing, Done), pick a start date and a due date, **Move to tomorrow**, and tick **Blocked** or **High priority**. Moving the due date before the start brings the start along.

Every change shows a message at the bottom left (above the bottom bar on a phone) with an **Undo** button. The message stays for ten seconds and pauses while you point at it or focus it; **Dismiss** closes it. If you miss it, press **Ctrl+Z** (Cmd+Z) to undo the last change, up to 20 times. Changes last until you reload; the sample data comes back.

### 6.7 The task panel

Select a task to open its panel. On wide screens the panel docks on the right; on smaller screens it slides up from the bottom. The panel shows the status, flags, notes, link, dates, milestone, what the task waits on, subtasks, updates, and the **Why it exists / What it becomes** block. Edit task is a preview in this demo; the other controls work. Press **Esc** or the close button to dismiss it.

### 6.8 Waiting on other tasks, links, and updates

- **Waits on:** pick tasks of the same project that come first, up to 50. A choice that would make a loop is not offered. Select one to open it, and use **Back to** to return. Lists show **Waiting on 2**. It informs and never blocks.
- **Link:** one web address, starting with `http://` or `https://`. Addresses typed in notes and updates can be opened too.
- **Updates:** short dated notes on progress, newest first.

## 7. Calendar

The calendar is a view inside Tasks. Open **Tasks**, then choose **Calendar**.

### 7.1 Reading the calendar

- Weeks start on Monday by default (you can change it to Sunday in Account). Today is outlined.
- Each day lists the tasks due that day as small pills. Milestones that fall due that day are shown with a flag icon.
- Done tasks are crossed out. Overdue tasks are tinted. High priority tasks carry an arrow.
- A day with more items than fit shows "+N more". On a phone, a day shows a count dot instead of pills.
- Days outside the current month are dimmed.

### 7.2 Moving around

- **Previous / Next:** change month.
- **Today:** jump back to the current month.
- The month is kept in the address bar as `?month=2026-11`.

### 7.2.1 With the keyboard

The month is one stop in the Tab order. Once you are in it:

- **Arrow keys** move by day and by week.
- **Home** and **End** go to the start and end of the week.
- **Page Up** and **Page Down** change month and keep the day number.
- **Enter** selects the day and shows its agenda below.

The first day of the week (Monday or Sunday) comes from Account > Preferences and changes the Calendar at once.

### 7.3 The day agenda

Select a day. Below the grid you see an agenda for that day: its milestones and tasks, each one opening the full task panel. This is also where you read future plans: select a day next week or next month to see what is scheduled.

### 7.4 Filtering

Use **Filter** to show one project at a time. The search box narrows the pills and the agenda to matching tasks.

## 8. Projects

### 8.1 The list

Projects opens as a set of cards. Each card shows the category, name, short description, status, progress (tasks done out of all tasks), and the next milestone.

- A project with an overdue task shows **At risk**.
- **Session only** marks projects you created in this visit.
- Use **Filter** for status, category, and **Show archived**.

### 8.2 The timeline

Choose **Timeline** to see every milestone from every project on one date axis. A pink line marks today. Bars are tinted by state (done, doing, overdue). Select a bar to open the milestone. On a phone, the timeline becomes a vertical list.

### 8.3 Creating a project

1. Select **New project** (on Projects, on Home, or from the palette).
2. Pick a template: **Software**, **Creative**, **Research**, **Multimedia**, or **Blank**.
3. Give it a name (optional) and select **Create project**.

The template sets the project's phases and adds a starter milestone and a couple of starter tasks. Delete or change them freely. The new project opens straight away and is marked as session only.

## 9. A project page

Open a project from its card. The header shows the name, a short description, the project status, and health. Five tabs sit under it.

### 9.1 Overview

- **Progress statement:** "1 of 7 tasks done" with a bar, and one line for requirements complete and note count.
- **Next milestone.**
- **Phases:** a row showing where the project is, such as Concept, Outline, Chapter one, Review, Release.
- **Recent changes.**
- **About** (objective, dates, tags) comes last and is deliberately quiet.

If unfinished tasks are due after the project's end date, the top of the page says how many.

### 9.2 Work

Four views, chosen at the top: **List**, **Chart**, **Month**, and, on a computer, **Both** (the month under the chart). **Export CSV** downloads the task list for a spreadsheet.

- **List:** tasks grouped by milestone. Each group shows the milestone state, due date, and task progress. Tasks with no milestone sit in a **No milestone** group.
- **Chart:** every task with a due date as a bar from its start to its due date, under its milestone. Tasks without a date are listed below it. Choose **Day**, **Week**, or **All** (the whole project; not on phones), move with the arrows or by dragging empty space, and press **Today** to come back. Finished tasks are hidden until you tick **Show done**. **Key** explains the colours: amber is due within two days, red is overdue.
- **Month:** the project's calendar. It opens on the next deadline and lists **Next up**, the next five.

With a mouse you can drag a bar to move it, pull either end to change one date, or drag the handle beside a name onto another milestone. Press **Esc** to cancel; every drag offers **Undo**. Without a mouse, select a task and change its dates or milestone in its panel.

### 9.3 Specs

Requirements, as a list or, with the **Coverage** switch, as a table showing for each requirement how many tasks carry it. Each row shows its ID, title, how many acceptance criteria are met, and how much work is linked. A row shows **No work yet** when no task is linked.

Open a requirement to read its description and acceptance criteria. A requirement is complete when it is **Met** and **Verified**.

### 9.4 Notes

The notes that belong to this project. **New note** starts one already tied to it. Selecting a note opens it in Notes.

### 9.5 History

A feed of changes to projects, milestones, tasks, and requirements, newest first, grouped by day. Select a change to see what was affected and what it was linked to. Writing in notes is not listed.

## 10. Notes

Your notepad. A note is text only and private to you.

- **New note** starts an empty one. The list shows pinned notes first, then the most recently edited.
- **Search** looks in titles, text, and tags. **Filter** by project (or **No project**) and by tag.
- The text **saves by itself** about a second and a half after you stop typing, and when you leave the note. The line above it says **Saving…**, **Saved**, or **Not saved** with **Retry**. In the demo it is kept only for the visit.
- If the same note was changed somewhere else, you choose **Keep mine** or **Use theirs**; nothing is overwritten silently.
- **Write** shows the text; **Preview** shows it formatted. Markdown works: headings, lists, **bold**, and links.
- **Project** moves a note into a project or out of every project. **Tags** are separated by commas.
- The **pin** keeps a note at the top, the **download** button saves it as a Markdown file, and the **bin** deletes it, with **Undo**. Deleted notes stay in Recently deleted for 30 days.
- A note in an archived project can be read but not changed.

An account holds up to 500 notes, 50,000 characters each and 2 MB of text altogether. Account > Your data shows how much you use.

Everything you write across projects, milestones, tasks, requirements, and notes can total 10 MB, with up to 100 projects, 2,000 tasks, and 10,000 links between requirements and tasks. Reaching a limit never deletes anything: shortening, finishing, and deleting always work.

## 11. Insights

Insights keeps to three numbers. Use the **Project** selector to look at one project or all of them.

- **Progress:** done tasks divided by all tasks.
- **Coverage:** requirements that are complete out of all requirements, plus how many have gaps.
- **Overdue:** open tasks and milestones with a date before today. They are listed below so you can act on them.

Under the cards, **By project** compares status, health, and progress. **How these are counted** repeats the definitions.

## 12. Account, preferences, and developer tools

### 12.1 Account

Open the account menu, then **Account and preferences**. You can edit your name and email, the first day of the week, density, reminders, and motion. This page is a preview: edits show an **Edited** chip and a **Reset** link, but nothing is saved.

The **Appearance** card has a **Theme** setting: Follow my device (the default), Light, or Dark. It changes the workspace at once; the landing and sign-in pages stay light. Like everything else in the demo it is not saved, so a reload goes back to following your device.

The **Keyboard** card turns the single-key shortcuts (Q and ?) on or off. Turn them off if you use speech input or press keys by accident. Ctrl+K and Ctrl+Z always work.

### 12.2 Developer tools

Developer tools are for reviewing the designed screens. Most people never need them.

- Turn them on from the account menu, from Account, or by adding `?dev` to the address.
- **Preview state:** Normal, Loading, Empty / first run, or Error. This shows how any page looks in each state.
- **Reset sample data:** removes what you added and changed this session.

## 13. Everyday workflows

### 13.1 Start a new project

1. Press **Ctrl+K**, type "New project", and press Enter.
2. Pick a template and name it.
3. On the project page, open **Work** and refine the starter tasks.
4. Open **Specs** and write what must be true when you are done.
5. Link tasks to requirements as you create them.

### 13.2 Plan your week

1. Open **Tasks**, then **Calendar**.
2. Find the week and the days with too much on them.
3. Select a heavy day to see its agenda.
4. Use **Quick add** (`Q`) with a day word to put new work on a lighter day.
5. Return to **Today** each morning to start.

### 13.3 Clear what is overdue

1. Select the **overdue** chip in the top bar.
2. Open each task and decide: do it, change its status, or move it.
3. Check **Insights** to confirm the Overdue number is falling.

### 13.4 Trace a requirement

1. Open the project, then **Specs**, then the requirement.
2. In **What it becomes**, follow the linked tasks.
3. If you see **No task yet**, that is the gap to close.
4. When the criteria are met, mark the requirement **Met**, then **Verified**.

### 13.5 Review what changed

1. Open the project, then **History**.
2. Select a change to see its links.
3. Mark it **Reviewed** when you are happy.

### 13.6 Finish a project

1. Check **Insights** for the project: progress at 100%, coverage complete, nothing overdue.
2. Mark each requirement **Met**, then **Verified**.
3. Set the project status to **Done**. Archive it when you no longer need it on the list.

## 14. On a phone or tablet

From 768px wide (a tablet or a narrow window) the workspace shows the slim icon rail on the left instead of the bottom bar; below that it uses the phone layout described here.

- The bottom bar has Home, Projects, Tasks, and Notes, with a round **+** in the middle for Quick add.
- The account button is at the top right. It includes Insights, Help, and the legal links.
- Detail panels slide up from the bottom and behave like a dialog: the page behind is paused until you close the panel with Esc or the close button. Filters open as a bottom sheet.
- The calendar shows a count per day. Select a day to read its agenda.
- The chart offers Day and Week; change dates and milestones in the task panel.
- Add Tsumugi to your home screen from the browser menu to open it like an app. It still needs a connection.
- Everything works with touch and with a keyboard.

## 15. Accessibility

- Every control can be reached and used with the keyboard. Single-key shortcuts can be turned off. Dialogs trap focus and return it when closed.
- Status is shown with an icon and a word as well as colour.
- Text is never smaller than 12 pixels, and controls are at least 24 pixels square.
- Motion is gentle. If your device is set to reduce motion, animations are turned off.
- Screen readers get labels for icon-only buttons, a live message when Quick add succeeds, and headings that follow the page structure.

## 16. Frequently asked questions

### Why did my task disappear?

In the demo, what you add and change lasts only for the visit. Reloading the page removes them. Use **Undo** (Ctrl+Z) to step back, or **Reset sample data** in the developer bar to clear everything on purpose.

### Why does a button say "Preview only"?

The action is not in the demo yet. The dialog says what the real product would do and confirms that nothing was changed.

### Why is today 12 November 2026?

The demo fixes the date so overdue, today, and upcoming always match the sample data.

### How do I put a task on a specific date?

Use a day word in Quick add (`tomorrow`, `fri`). Tasks added from the inline field on Today are due today.

### Where did Milestones, Requirements, Assets, Revisions, Documentation, Reports, and Settings go?

They were folded into the five destinations. Milestones are on Projects (Timeline) and each project's Work tab. Requirements are under Specs. Documents became Notes; uploaded files are no longer kept. Revisions are under History. Reports became Insights, and Settings became Account. Old links still redirect to the right place.

### Can I share a link to what I am looking at?

Yes. The view, filters, selected record, and calendar month are in the address bar.

## 17. Glossary

- **Acceptance criteria:** the checks that show a requirement is met.
- **Coverage:** how many requirements are complete.
- **Lens:** the Why it exists / What it becomes block on a record.
- **Milestone:** a dated checkpoint that groups tasks.
- **Note:** your own writing, with or without a project.
- **Phase:** a stage of the project, such as Concept or Review.
- **Requirement:** something that must be true when the project is done.
- **Session only:** added in this visit and not saved.
- **Specs:** the project tab that holds requirements.

## 18. Coming later

These are not in the individual workspace yet.

- Sync between devices without reloading, and use without a connection.
- Notifications and reminders.
- Dragging on the calendar.
- A team workspace with people, roles, and sharing. It will be a separate workspace type so the individual workspace stays simple.
