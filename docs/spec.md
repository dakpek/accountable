# Spec: Accountable

This describes the whole product as it stands today: what it's for, what it does, how it looks and how it's built. It is the authority on what Accountable should do. The look follows the brand skill (`.claude/skills/brand`), and the stack is in `docs/TECH_STACK.md`.

Each change to the product updates this file, so that it always describes the product with that change included. Requirement (R), decision and success criterion (SC) numbers are cited in the code and tests, so keep them stable: add new numbers at the end, and don't reuse old ones.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies it deals with, who its contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## The product

Accountable is a business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one salesperson, running on their own computer and used every day for real work. It does the everyday CRM essentials really well. It should feel sharp, modern and professional, and be a pleasure to use.

It has five sections:

- **Dashboard**, the landing page: how sales are going at a glance, and what needs following up.
- **Pipeline**: the deals as cards on a board, one column per stage.
- **Deals**: the potential sales, with their stage, value and close date.
- **Contacts**: the people the business deals with. A lead is a contact with the Lead status, so there's no separate list of leads.
- **Organizations**: the companies the business deals with.

And four kinds of record: organizations, contacts, deals and activities (R13 to R18).

### Not in the product

Sign-in, user accounts or several users; a record of who did what; following the device's own dark mode setting; a layout for phones; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data; use from any computer other than the one it runs on.

## Decisions

Choices that shape the product, and the reasons for them. The requirements follow them.

1. **Brand source.** The brand lives in the brand skill, which takes priority over general design guidance.
2. **A reset keeps a backup.** Accountable holds real work, and `npm run seed` replaces everything. It first copies the current database to `backend/data/backups/`, with a timestamp in the file name, and prints where it went. This is a file copy, not an export feature.
3. **Starting with no data.** `npm run seed -- --empty` resets to an empty database, also after a backup. The sample data is the default.
4. **Close date on Won and Lost.** Revenue by month needs an actual close date, so moving a deal to Won or Lost sets its close date to today. It can be edited afterwards. Moving the deal back to an open stage leaves the date alone.
5. **What "value that reached each stage" means in the funnel.** For each stage from New to Won, it is the total value of the deals that have reached that stage or a later one at some point. Lost deals count up to the furthest stage they reached. The furthest stage comes from the deal's stage history.
6. **Changing a contact's organization** is blocked while the contact is the main contact on deals that aren't with the new organization, because a main contact must work at the deal's organization. The message names those deals.
7. **Changing a deal's organization** clears its main contact if they don't work at the new one. The form warns first, and puts the contact back if their organization is chosen again.
8. **The reason a deal was lost** is optional. Moving a deal to Lost opens a small dialog that asks for it. Skipping or closing the dialog leaves the reason empty and doesn't stop the move.
9. **Six stages, five brand colors.** Won is Sea Green and Lost is Raspberry, because the meaning matters more than the brand's color order. The open stages use Cerulean, Marigold, Coral and Midnight. See [Colors](#colors).
10. **One-time setup.** A fresh copy needs Node and uv already installed, then `npm install`, then `npm run dev`. uv installs the Python side by itself. `docs/STATUS.md` gives the steps.
11. **The sample data ages.** Its dates are relative to the day it's loaded, so after a few weeks without a reset it looks out of date. That is accepted.
12. **The light or dark choice lives in the browser.** It's a display preference, not business data, so it's kept in the browser's local storage rather than the database. That way it can be applied before the page first draws, with no flash of light mode. Clearing the browser's data brings back light mode.
13. **Midnight becomes Sea Mist in dark mode.** Midnight `#073B4C` would almost vanish on the dark page background, so wherever it's used as a color (the Negotiation stage, the Note activity type, the sidebar mark), dark mode uses Sea Mist `#CDD8DB`. Midnight stays as the text color on bright fills, such as the primary button, in both modes.
14. **Pipeline cards get a raised surface in dark mode.** The brand asks for black panels and cards, but a black card in a black column can't be seen without an outline. As light mode does with its pale grey cards, dark mode puts cards on a dark surface (`#0B2B36`), and uses the same surface for tooltips and menus that open over black panels.

## Requirements

### General

- R1. The app opens on the dashboard. A sidebar links to Dashboard, Pipeline, Deals, Contacts and Organizations.
- R2. All money is in US dollars and shown with its currency: `$48,500 USD` in full, and `$1.2M USD` in short form on the dashboard's bars and chart. Chart axes leave out "USD".
- R3. Dates are shown as `12 Dec 2026`. The follow-ups and recent activity panels leave out the current year. "Today", "overdue" and "late" use the computer's local date.
- R4. Every change is saved to the database at once. It's still there after a refresh and after a restart. The light or dark mode is the one exception: it's kept in the browser (decision 12).
- R5. Nothing needs the internet once it's installed. Fonts are bundled with the app, and saving and loading work while the computer is offline.
- R6. Light mode by default, with a dark mode (R50 to R52). Designed for screens 1280 px wide and wider. It still works down to 1024 px.

### Tables (Organizations, Contacts, Deals)

- R7. Each table has a search box that filters rows as you type, ignoring case. It matches every text column shown, including the names of linked records, but not numbers, money or dates.
- R8. Clicking a column heading sorts by it. A second click reverses the order. The column being sorted shows an arrow. Stages sort in pipeline order.
- R9. A "New +" button, such as "New deal +", opens a form to add a record. Each row has Edit and Delete in a row menu. Clicking a row opens the record's page. A line under the table counts the rows, or the matches during a search.
- R10. An empty table, or a search with no results, says so in plain words and offers the "New +" button. A search with no results also offers "Clear search".

Table columns and default sort:

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open value | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Close date |

- R11. The Contacts table has a status filter with options All, Lead, Qualified and Customer, shown as a segmented control with a count on each. A contact added while a status is chosen starts with that status.
- R12. A late deal (open, close date before today) shows its close date in Raspberry with a "Late" badge, in the Deals table, on its pipeline card and on record pages.

### Records and rules

- R13. **Organization:** name (required), website, industry, notes. A website typed without `https://` still opens as a website.
- R14. **Contact:** name (required), email (checked for a valid form), phone, job title, organization (optional, for people such as freelancers), status (required: Lead, Qualified or Customer, default Lead).
- R15. **Deal:** name (required), organization (required), main contact (optional; the picker offers only contacts at the chosen organization), stage (required, default New), value in USD (required, whole dollars from 0 to $1,000,000,000,000), probability of close (0 to 100, whole numbers), close date (required; a new open deal starts with one a month ahead), lost reason (optional, shown only when the stage is Lost, and cleared when the deal leaves Lost).
- R16. Default probabilities: New 10%, Qualified 20%, Proposal 40%, Negotiation 60%, Won 100%, Lost 0%. When a deal's stage changes, its probability becomes the new stage's default. In the deal form, a probability typed in is kept even if the stage changes too, and changing the stage back before saving restores the saved probability. A probability set by hand stays until the next stage change.
- R17. Expected revenue of a deal = value x probability. Totals of open value and expected revenue count only open deals (not Won or Lost).
- R18. **Activity:** type (Note, Call or Email), contact, deal or both (at least one), description (required), when it happened (date and time, default now), follow-up date (optional), done (only when there is a follow-up). It shows on the timeline of each record it's linked to.
- R19. When a deal changes stage, whether on the pipeline, on its page, in the edit form or anywhere else, a stage-change entry is added by itself: "Moved from Proposal to Negotiation". A new deal gets one too, such as "Added at New", so every deal has a full stage history. Stage-change entries show in the deal's timeline and in recent activity. They can't be edited or deleted on their own.
- R20. Moving a deal to Won or Lost sets its close date to today (decision 4). In the deal form, choosing Won or Lost fills in today for new and existing deals, unless a date has been typed.

### Deleting

- R21. Every delete asks first in a dialog that names the record and says what happens to linked records. The delete button is Raspberry. For organizations and contacts, it stays off until the linked records have been checked, and the dialog says if they can't be.
- R22. Deleting an **organization** also deletes its contacts, its deals and all their activities. The dialog gives the counts: "This also deletes 3 contacts, 2 deals and 14 activities."
- R23. A **contact** who is the main contact on any deal can't be deleted. The dialog lists those deals, each a link, and offers no delete button. Deleting any other contact deletes the activities linked only to them. Activities also linked to a deal stay, without the contact.
- R24. Deleting a **deal** deletes its stage-change entries and the activities linked only to it. Activities also linked to a contact stay on that contact's timeline, without the deal.
- R25. Deleting an **activity** asks first too.

### Record pages

- R26. **Organization page:** header with name, industry and website (opens in a new tab), and Edit and Delete. Under it, the number of contacts, the number of open deals and the open value, then the notes if there are any. Then two panels: its contacts (name, job title, status) and its deals (name, stage, value, close date, late badge). "New contact" and "New deal" buttons fill in this organization.
- R27. **Contact page:** header with name, status badge, job title, organization (link), email (mailto link) and phone, and Edit, Delete and "Log activity". A panel of the deals where they're the main contact. A timeline of their activities.
- R28. **Deal page:** header with name, stage badge, organization and main contact (links), and Edit, Delete and "Log activity". Under it, a stage selector with all six stages changes the stage in place: the deal goes to the bottom of its new column, choosing Lost asks for a reason first (decision 8), and choosing the current stage does nothing. Then the value, probability, expected revenue and close date (late badge if late), and the lost reason if Lost. A timeline of its activities and stage changes. Logging an activity here fills in the deal and its main contact.
- R29. **Timelines** show newest first, grouped by day. Each entry has an icon for its type, the description, the time, and the linked contact or deal if it isn't the page being viewed. A follow-up shows its date and a checkbox to mark it done, or not done again. Overdue follow-ups show in Raspberry. Notes, calls and emails have Edit and Delete in an entry menu.
- A link to a record or page that doesn't exist says so in plain words, with a link back.

### Pipeline

- R30. One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost. Each column header shows the stage name, the number of deals and the total value. Open stages also show the expected revenue; Won and Lost show "Closed" in its place.
- R31. Above the board: the total value and the expected revenue of all open deals.
- R32. A card shows the deal name, organization, value, probability (as a figure and a thin bar in the stage color), close date and main contact's initials, and the lost reason if there is one. Late cards have a pale Raspberry background and the late badge in place of the initials. Clicking a card opens the deal page.
- R33. A card can be dragged to any position in any column, including a new position in its own column. It stays exactly where it was dropped, after a refresh and after a restart. Moving to another column changes the stage and probability (R16), adds the stage-change entry (R19) and, for Won or Lost, sets the close date (R20). Dropping on Lost from another column asks for an optional reason (decision 8).
- R34. All the totals update as soon as the card is dropped, before the server replies. If the server fails, the card goes back, a message says the move wasn't saved, and any dialog asking for a lost reason closes.
- R35. Each open column ends with an "+ Add deal" button that opens the new deal form with the stage set to that column. The new card goes at the bottom of the column, just above the button.
- R36. Dragging also works with the keyboard: focus a card, Space to pick it up, arrows to move it, Space to drop it, Escape to cancel. Enter opens the deal.

### Dashboard

- R37. **Summary.** The dashboard opens with plain sentences, built from the data: "This month you've won 3 deals worth $96,400 USD. There are 18 open deals worth $1,284,500 USD, with $420,500 USD expected. 2 follow-ups are overdue." The overdue part appears only when there are overdue follow-ups, in Raspberry. The wording handles one and none ("1 deal", "no deals yet"). Under it, a line of small facts: the win rate over the last 12 months (won / (won + lost), by count), the change in revenue won on last month, and the number of late deals. Each fact has plain wording for when there's nothing to show.
- R38. **Last 12 months**, full width, covering this calendar month and the 11 before it. One chart: revenue from Won deals per month as a line with a light fill, by close date, and below it, on the same months, the number of deals won and lost as grouped bars. The current month has a pale band behind both parts and its revenue labelled.
- R39. Not used. (Merged into R38.)
- R40. **Sales funnel:** for New, Qualified, Proposal, Negotiation and Won, the value that reached that stage (decision 5). Shown as left-aligned horizontal bars in the stage colors, with the value and the share of the first stage's value inside each bar, and between bars the share that carried on to the next stage. Bars keep a minimum width so that their figures fit.
- R41. **Pipeline by stage:** a thin horizontal bar under the summary, split into the open stages by value, with each stage's name and value under its part, and the number of deals, value and expected revenue in its tooltip. Stages with no value are left out. Clicking it opens the Pipeline.
- R42. **Follow-ups:** follow-ups not yet done, with three tabs giving their counts: Overdue (Raspberry), Today, and Next 14 days (which starts tomorrow). With no tab chosen, the panel lists the overdue ones, then the first four under "Coming up", with a link to show the rest. A tab narrows the list, and clicking it again clears it. Each follow-up shows the description, the linked contact, deal or both, and the date, with a checkbox to mark it done. A marked follow-up leaves the list at once, and comes back if the server refuses. Follow-ups more than 14 days away aren't listed.
- R43. **Recent activity:** the 10 newest activities and stage changes, as a vertical timeline with a dot in each type's color. Each gives its description, then its type, a link to its contact or deal, and when ("Call on Priya Raman, 4 hours ago").
- R44. Every figure on the dashboard comes from the database. It reflects any change made elsewhere, such as a deal marked Won or a new follow-up, without restarting.

### Sample data

- R45. When the database file doesn't exist, the backend creates it and loads the sample data. `npm run seed` loads it on purpose, after a backup (decision 2).
- R46. 15 organizations across 9 industries, 40 contacts across all three statuses (two of them freelancers with no organization), 36 deals across all six stages and 80 activities of all three types, plus the deals' stage changes.
- R47. In each of the last 12 months at least one deal was won and one lost, with more won than lost overall (13 and 12), so that both parts of the chart show something every month. The 11 open deals close over the next 3 months, except for 3 that are late. Every deal has a stage history that's consistent with its stage, so the funnel works. Activities on closed deals are dated while the deal was open.
- R48. Follow-ups: some overdue, some due today, some in the next two weeks, one later, and some done.
- R49. Names, companies and emails are made up and believable (emails at `example.com` domains). The generator uses a fixed random seed, with dates relative to the day of loading, so each reset gives the same kind of data shifted to today.

### Dark mode

- R50. A button at the bottom of the sidebar switches between light and dark mode, so it's in the same place on every page, including the page for a missing record. It names the mode it switches to, with an icon: a moon and "Dark mode" in light mode, a sun and "Light mode" in dark mode. It works with the keyboard and tells screen readers whether dark mode is on. Switching takes effect at once, without a reload, and keeps anything typed in an open form.
- R51. Light mode is the default. The app remembers the choice after a refresh, a restart and a reset of the data (decision 12). The saved mode applies before the page first draws, so there's no flash of the other mode. If the browser can't store the choice, the button still works for the visit and the app opens in light mode next time.
- R52. Everything follows the mode: the sidebar, every page, panels, tables, the pipeline, badges, charts and their tooltips, dialogs, menus, comboboxes, toasts, form fields and errors, and empty states. Light mode looks exactly as it did before dark mode was added, apart from the button.

## Design

The look comes from mockup B, "Written summary" (`docs/mockups/b-written-summary.html` and `.png`). It was chosen because it opens the dashboard with a plain sentence anyone can read at a glance, shows revenue and deal counts on one chart that shares the months, and shows each deal's probability on its pipeline card. Where this spec and the mockup differ, follow the spec.

### Layout

- A white sidebar (black in dark mode), 216 px wide, floating on the page background with 16 px around it, an 18 px radius and a soft shadow. It stays in view as the page scrolls. At the top is a Midnight square mark with a Sea Green tick (in dark mode, a Sea Mist square with a dark Sea Green `#057A5B` tick, as Sea Green on Sea Mist is too faint), then the wordmark "Accountable" in Instrument Sans and the tagline "Sales, in order." in Instrument Serif italic. Each nav item has an icon and, on the right, its count in JetBrains Mono (open deals for Pipeline, all records for the tables). Dashboard instead shows the number of overdue follow-ups in a Raspberry pill, when there are any. The current item has a pale Sea Green background (`#E0F8F1`), Midnight text and a dark Sea Green icon; in dark mode, a dark Sea Green tint (`#01271D`), Sea Mist text and a light Sea Green icon. The light and dark mode button sits at the bottom of the sidebar, below the nav (R50).
- The main area has the page background `#F0F4F5`, or `#04232E` in dark mode. The dashboard starts with the date on the left and "New deal" and "Log activity" on the right, then the summary sentence at 32 px. Other pages start with a title (30 px, semibold, Midnight) and a short line under it, with their main button and figures on the right. Record pages have a link back to their table above the title.
- Content sits in white panels with an 18 px radius and no outline, separated by a very soft shadow (`0 1px 2px rgba(7,59,76,.06), 0 4px 16px rgba(7,59,76,.05)`). In dark mode the panels are black and need no shadow: the black stands apart from the dark page. There are no one-edge borders and no rules across the top of the page.
- Spacing is on a 4 px grid, with 20 px between panels.

### Type

- Instrument Sans for headings and body: 14 px body, 13 px table cells, labels of about 12 px in sentence case with a little letter-spacing.
- JetBrains Mono for numbers in tables, money, percentages, dates in tables and the numbers in the dashboard summary, with tabular figures so columns line up.
- Instrument Serif only for the tagline and the empty-state lines.

### Colors

Light mode is as it has always been. Dark mode follows the brand's dark surfaces: a `#04232E` page, black panels and Sea Mist ink.

| Use | Light | Dark |
|---|---|---|
| Page background | `#F0F4F5` | `#04232E` |
| Panels, sidebar, dialogs, pipeline columns | White | Black `#000000` |
| Pipeline cards, tooltips, menus, chips (decision 14) | Pale grey `#F6F9F9` for cards, white for the rest | `#0B2B36` |
| Primary button, focus ring, drop line | Sea Green `#06D6A0`, Midnight text | The same |
| Current nav item, chosen tab or segment | Pale Sea Green `#E0F8F1`, Midnight text | Dark Sea Green tint `#01271D`, Sea Mist text |
| Ink | Midnight `#073B4C`; secondary text `#4C727E` | Sea Mist `#CDD8DB`; secondary text `#8FA9B1` |
| Links and info | Dark Cerulean `#0E7194` | Light Cerulean `#5CC0E3` |
| Late badge, overdue pill, delete button | Raspberry `#EF476F`, white text | The same |
| Late, overdue and error text | Dark Raspberry `#C42850` | Light Raspberry `#F57D9A` |

Stages are used on badges, pipeline column headers, the funnel and the pipeline bar:

| Stage | Light | Dark |
|---|---|---|
| New | Cerulean `#118AB2` | The same |
| Qualified | Marigold `#FFC145` | The same |
| Proposal | Coral `#F78C6B` | The same |
| Negotiation | Midnight `#073B4C` | Sea Mist `#CDD8DB` (decision 13) |
| Won | Sea Green `#06D6A0` | The same |
| Lost | Raspberry `#EF476F` | The same |

Contact status: Lead is Marigold, Qualified is Cerulean and Customer is Sea Green. Activity type: Note is Midnight (Sea Mist in dark mode), Call is Coral, Email is Cerulean and a stage change is Sea Green.

Badges are a pale tint of the color with a dot in the color itself and text in a darker shade of it. Text and thin chart lines use darkened shades that reach 4.5:1 contrast on white: Sea Green `#057A5B`, Marigold `#8A5A00`, Coral `#B4482A`, Cerulean `#0E7194` and Raspberry `#C42850`. Solid fills (bars, pills, column headers) use the brand colors as they are. Gradients appear only as the light fill under the revenue line.

In dark mode the same rules apply the other way round. Badges and highlights such as the late card use a dark tint (the color at 18% over black: Sea Green `#01271D`, Marigold `#2E230C`, Coral `#2C1913`, Cerulean `#031920`, Raspberry `#2B0D14`, Sea Mist `#252727`). Text and thin chart lines use lightened shades that reach 4.5:1 on the page background, on black and on the card surface: Sea Green `#3DE3B6`, Marigold `#FFD27A`, Coral `#FAA58A`, Cerulean `#5CC0E3`, Raspberry `#F57D9A`, and Sea Mist itself for Negotiation and Note. Solid fills keep the brand colors, with Sea Mist for Negotiation.

Faint text (`#8AA3AB`, or `#5D7D87` in dark mode) is only for placeholders and the hint in an empty pipeline column. Those are left out of the 4.5:1 rule in both modes, and dark mode keeps them at least as clear as light mode does.

### Charts

- In the 12-month chart, won is Sea Green and lost is Raspberry, with the revenue line in dark Sea Green (light Sea Green `#3DE3B6` in dark mode).
- There are no chart borders, the grid lines are faint horizontal lines only, and the axis labels are 11 px JetBrains Mono. Tooltips are white panels with a soft shadow (the `#0B2B36` surface in dark mode). Grid lines, axis labels, the current month's band and the fill under the line all follow the mode.
- Money on axes is in short form (`$250K`). Tooltips show the full amount with USD.

### Dashboard arrangement

```
| Date                                   New deal | Log activity |
| Summary sentence (max 980 px wide)                           |
| Small facts: win rate, change on last month, late deals      |
| Pipeline by stage (thin bar)                                 |
| Last 12 months: revenue line over won and lost bars (full)   |
| Sales funnel, 1.15fr | Follow-ups, 1fr | Recent activity, 1fr |
```

### Pipeline arrangement

Six white columns side by side, at least 780 px tall, 16 px radius, with a soft shadow. A card can be dropped anywhere in a column, and the board scrolls sideways on screens narrower than about 1440 px. Each column starts with a solid header block in its stage color (white text on Cerulean, Midnight and Raspberry; Midnight text on Marigold, Coral and Sea Green; in dark mode, Midnight text on the Sea Mist Negotiation header). Cards sit on a very pale grey (`#F6F9F9`), or `#0B2B36` in dark mode, 11 px radius, with no shadow. A card being dragged turns white (Sea Mist's dark tint `#252727` in dark mode), tilts slightly and gains a deep shadow. A short Sea Green line shows where it will land. Open totals sit in two small white chips (`#0B2B36` in dark mode) at the top right, beside "New deal".

### Forms and dialogs

- Add and edit forms open in a dialog with labels above the fields. Required fields are marked. Errors show under the field in dark Raspberry and in plain words ("Enter a name").
- Pickers for organization, contact and deal are searchable comboboxes.
- Value has a `$` prefix and a `USD` suffix, and accepts commas. Probability has a `%` suffix.
- Save is the primary button (Sea Green). Cancel is a plain text button. Escape closes the dialog.
- Focus starts on the first field, or on Cancel in a delete dialog.
- After a save or a delete, a short toast at the bottom right confirms it ("Deal saved"). A change that fails says why, in the form or in a toast.
- Dialogs, fields, menus, comboboxes and toasts follow the mode (R52): black dialogs, Sea Mist text and light Raspberry errors in dark mode.

### Words

Short labels, plain English, no exclamation marks: "New deal", "Log activity", "Mark done", "Delete organization". Empty states are one plain sentence, such as "No deals here yet."

## Architecture

### Repo layout

```
package.json          root npm scripts, workspaces: ["frontend", "e2e"]
pyproject.toml, uv.lock
backend/
  accountable/        FastAPI app: main.py, db.py (tables), schemas.py, stages.py, api/, services/, seed.py
  data/               accountable.db and backups/ (git-ignored)
  tests/              pytest
frontend/             Vite + React + TypeScript
  src/                pages/, components/, api/, lib/ (formatting, stage config, validation), styles/
e2e/                  Playwright Test
```

### Backend

- FastAPI with uvicorn on `127.0.0.1:8000`. All routes are under `/api`. Pydantic models validate the requests and responses.
- SQLAlchemy Core tables. The engine turns on SQLite foreign keys (`PRAGMA foreign_keys=ON`) on every connection. Each request is one transaction. Cascades are written in the service layer, so that the delete rules are explicit and tested.
- Every change of stage, from any path, goes through the same service code, so its side effects (R16, R19, R20) are the same everywhere.
- The database path comes from `ACCOUNTABLE_DB`, defaulting to `backend/data/accountable.db`. A relative path starts at the repo root. The tests set their own path.
- On startup, the app creates the tables if needed and loads the sample data if the database is new.
- Times are stored as the computer's local time, without a time zone.

### Data model

| Table | Columns |
|---|---|
| organizations | id, name, website, industry, notes, created_at, updated_at |
| contacts | id, name, email, phone, job_title, organization_id (null, FK), status (`lead`/`qualified`/`customer`), created_at, updated_at |
| deals | id, name, organization_id (FK), contact_id (null, FK), stage, value (integer USD), probability (0-100), close_date, lost_reason, position (integer, order within its stage), created_at, updated_at |
| activities | id, type (`note`/`call`/`email`/`stage_change`), contact_id (null, FK), deal_id (null, FK), description, occurred_at, follow_up_date (null), done (bool), from_stage, to_stage (stage changes only; from_stage is null when the deal was added), created_at, updated_at |

There are indexes on the foreign keys, on `(stage, position)` and on `follow_up_date`. Optional text is stored as an empty string, not null. Check constraints limit status, stage, type, value and probability to valid values, and require `contact_id` or `deal_id` on every activity.

### API

| Method and path | Purpose |
|---|---|
| `GET/POST /api/organizations`, `GET/PUT/DELETE /api/organizations/{id}` | CRUD. `GET {id}` includes its contacts and deals |
| `GET /api/organizations/{id}/delete-impact` | Counts of the contacts, deals and activities that will go |
| `GET/POST /api/contacts`, `GET/PUT/DELETE /api/contacts/{id}` | CRUD. `GET {id}` includes the organization, deals and timeline |
| `GET /api/contacts/{id}/delete-impact` | The deals blocking the delete, if any, and the activity count |
| `GET/POST /api/deals`, `GET/PUT/DELETE /api/deals/{id}` | CRUD. `GET {id}` includes the timeline. `probability_edited` and `close_date_edited` say whether those were typed in (R16, R20) |
| `POST /api/deals/{id}/move` | Body `{stage, index, lost_reason?}`. Sets the stage and position and applies R16, R19 and R20 |
| `GET/POST /api/activities`, `PUT/DELETE /api/activities/{id}` | Notes, calls and emails, with stage changes in the list. Stage changes are refused on PUT and DELETE |
| `PATCH /api/activities/{id}/done` | Mark a follow-up done or not done |
| `GET /api/dashboard?today=YYYY-MM-DD` | All the dashboard figures in one response, for the browser's local date |
| `GET /api/health` | Says the backend is running |

Tables load whole lists (the data is small) and search and sort in the browser. Errors return `{detail}` with a plain message the UI can show as it is: 404 for a missing record, 409 for a blocked delete, a blocked organization change or a change to a stage-change entry, and 422 for invalid input. A 409 caused by deals also lists them in `blocking_deals`.

Positions: moving a card renumbers the positions of the cards in the columns it left and joined, so that every column runs 0..n-1. Deleting a deal renumbers its column too.

### Frontend

| Need | Library |
|---|---|
| Routing | React Router (`/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`) |
| Server data and optimistic updates | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Dialogs, menus, comboboxes, toasts | Radix UI primitives, plus `cmdk` for comboboxes and `sonner` for toasts |
| Forms | React Hook Form with Zod |
| Dates | date-fns |
| Icons | lucide-react |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |

Styling uses CSS modules with brand values as CSS variables in `src/styles/tokens.css`. Every color, in both modes, is a token there and nowhere else: the light values on `:root`, and the dark values under `[data-theme="dark"]` on the `<html>` element. Components, charts and the stage and status config use the tokens, never their own color values. A short inline script in `index.html` reads the saved mode from local storage (key `accountable-theme`, value `light` or `dark`) and sets `data-theme` before the app loads (R51). Dark mode adds no dependencies. Vite runs on `localhost:5173` and passes `/api` through to the backend.

Each change refetches the related queries, so the dashboard, the pipeline and the record pages always show the latest data.

### Commands

They work the same on Mac, Linux and Windows.

- `npm run dev`: starts uvicorn (through `uv run`) and Vite together, and prints the address to open.
- `npm run seed`: backs up the database, then resets it to the sample data. `npm run seed -- --empty` resets it to an empty database (decisions 2 and 3).
- `npm test`: pytest, then Vitest, then Playwright. It carries on to the next suite if one fails, and exits with an error if any failed. `npm run test:api`, `npm run test:web` and `npm run test:e2e` run one suite.

## Testing

- **Backend (pytest):** each endpoint, plus validation; every business rule above, including the delete rules, stage changes and positions; every dashboard figure against hand-built data; the sample data's counts and coverage; the backup and the empty reset.
- **Frontend (Vitest):** money, date and percentage formatting; late and overdue checks; the pipeline totals and moves; form validation; the table, the deal form, the delete dialogs and the dashboard's summary and follow-ups; the mode button and saving the choice.
- **End to end (Playwright with installed Chrome):** at least one test for each of success criteria 1 to 7 and 9, including opening in light mode when the browser can't read the saved mode. It starts the app itself, with its own database and ports, so `npm run dev` can stay running. Every test fails on any unexpected browser console error.
- Passing tests are necessary but not enough: see success criterion 8.

## Success criteria

The end-to-end tests are named after these numbers (`sc1` to `sc7`, and `sc9`).

1. Someone non-technical can start Accountable with the one documented command, open it in a browser and land on the dashboard, with sample data on every screen.
2. Organizations, contacts (leads, qualified contacts and customers) and deals can each be added, found by searching, sorted, edited and deleted from their tables, and every change is still there after a refresh and after a restart. Deleting asks first. The reset command brings back the sample data.
3. Contacts can be filtered by status, and each record's page shows the records it's linked to. Deleting follows R21 to R25: an organization takes its contacts, deals and activities with it, and a contact who is the main contact on a deal can't be deleted.
4. Dragging a deal to another column on the pipeline changes its stage and its probability of close, and the deals list shows both. A card dropped anywhere in a column, including higher or lower in its own column, stays there after a refresh. The board's and the columns' totals and expected revenue change as soon as the card moves. A deal added in a column starts at that stage, and late deals stand out.
5. An activity or follow-up logged on a contact or deal appears in its timeline, newest first, and so does an entry for each change of a deal's stage. Follow-ups show on the dashboard as upcoming or overdue until they're marked done.
6. The dashboard's figures match the data, and they reflect a deal marked won or a new follow-up.
7. Every screen is sharp, modern and professional, and follows the brand. The dashboard is visually stunning, with a line chart, a bar chart and a visual of the pipeline.
8. Before a change is called done, someone has used it end to end in a real browser, the way a salesperson would, with each screen it affects checked by eye and no errors in the browser's console.
9. Accountable opens in light mode. The button in the sidebar switches every page to dark mode and back, and the choice is still there after a reload. Dark mode follows the brand as well as light mode does, and its text meets the same contrast rules.
