# Spec: the Accountable MVP

This is the spec for the MVP described in `docs/intent.md`: what it does, and how it looks and is built. It follows the brand skill (`.claude/skills/brand`) and the stack in `docs/TECH_STACK.md`.

## Decisions

These were open concerns. Each one has been answered, and the rest of the spec follows these answers.

1. **Brand source.** The brand lives in the brand skill (`.claude/skills/brand`), and `AGENTS.md` points to it.
2. **The reset command can destroy real work.** Accountable is for real daily use, and `npm run seed` replaces everything with the sample data. The seed command first copies the current database to `backend/data/backups/` with a timestamp in the file name and prints where it went. This is a file copy, not an export feature.
3. **There is no way to start with empty data.** Real use starts on top of the sample data, and the reset brings it back. `npm run seed -- --empty` resets to an empty database (also with a backup first). The sample data stays the default.
4. **Close date on Won and Lost.** "Revenue won month by month" needs an actual close date, and the intent doesn't say when it is set. Moving a deal to Won or Lost sets its close date to today. It can still be edited afterwards. Moving it back to an open stage leaves the date alone.
5. **What "value reaching each stage" means for the funnel.** For each stage from New to Won, the funnel shows the total value of deals that have reached that stage or a later one at some point. That includes lost deals, which count up to the furthest stage they reached before being lost. The furthest stage comes from the deal's stage history.
6. **Changing a contact's organization.** If the contact is the main contact on deals with their old organization, the rule "only someone at that organization" would break. The change is blocked, and the message names those deals, the same way as deleting a contact.
7. **Changing a deal's organization** clears its main contact if they don't work there. The form warns first.
8. **Lost reason on the pipeline.** Dropping a card on Lost opens a small dialog asking for an optional reason. "Skip" leaves it empty, and cancelling it doesn't stop the move.
9. **Six stages, five brand colors.** The brand gives five colors in order. Won gets Sea Green and Lost gets Raspberry, because the meaning matters more than the order. New, Qualified, Proposal and Negotiation use Cerulean, Marigold, Coral and Midnight. See [Colors](#colors).
10. **"One command" also needs one-time setup.** A fresh copy needs `npm install` before `npm run dev`. `uv` installs the Python side by itself when `npm run dev` runs. `docs/STATUS.md` will give both steps. Node and uv must already be installed. That is acceptable.
11. **Sample data dates.** The sample data is generated relative to the day it's seeded, so late deals and overdue follow-ups stay late and overdue. After a few weeks of real use without reseeding, the sample data will look out of date. That is accepted.

## Chosen look

Mockup B, "Written summary" (`docs/mockups/b-written-summary.html` and `.png`), was chosen on 15 Dec 2026. The reason given was that it is excellent. Compared with the other two, it opens the dashboard with a plain sentence anyone can read at a glance, shows revenue and deal counts on one chart that shares the months, and its pipeline cards show each deal's probability. The design and dashboard requirements below follow it. The app should match it closely, with these differences:

- The mockup has no pipeline-by-stage visual. The built dashboard adds it as a thin bar under the summary (R41), because the intent asks for a visual of the pipeline.
- The mockup loads fonts from Google Fonts. The app bundles them (R5).
- The mockup's figures come from `docs/mockups/data.js`. The app's come from the database.

## Requirements

### General

- R1. The app opens on the dashboard. A sidebar links to Dashboard, Pipeline, Deals, Contacts and Organizations.
- R2. All money is in US dollars and shown with its currency: `$48,500 USD` in tables and forms, and `$1.2M USD` in short form on the dashboard.
- R3. Dates are shown as `12 Dec 2026`. "Today", "overdue" and "late" use the computer's local date.
- R4. Every change is saved to the database at once. It's still there after a refresh and after a restart.
- R5. Nothing needs the internet once it's installed. Fonts are bundled with the app, not loaded from Google Fonts at runtime.
- R6. Both light mode and dark mode, decided by the user with a small toggle at the top, designed for screens 1280 px wide and wider. It should still work down to 1024 px.

### Tables (Organizations, Contacts, Deals)

- R7. Each table has a search box that filters rows as you type, ignoring case. It matches every text column shown, including the names of linked records.
- R8. Clicking a column heading sorts by it. A second click reverses the order. The column being sorted shows an arrow.
- R9. A "New +" button opens a form to add a record. Each row has Edit and Delete in a row menu. Clicking a row opens the record's page.
- R10. An empty table, or a search with no results, says so in plain words and offers the "New +." button.

Table columns and default sort:

| Table | Columns | Default sort |
|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count), Open value | Name |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name |
| Deals | Name, Organization, Main contact, Stage, Value, Probability, Expected revenue, Close date | Close date |

- R11. The Contacts table has a status filter with options All, Lead, Qualified and Customer, shown as a segmented control with a count on each.
- R12. A late deal (open, close date before today) shows its close date in Raspberry with a "Late" badge, in the Deals table and on its pipeline card.

### Records and rules

- R13. **Organization:** name (required), website, industry, notes.
- R14. **Contact:** name (required), email, phone, job title, organization (optional), status (required: Lead, Qualified or Customer, default Lead).
- R15. **Deal:** name (required), organization (required), main contact (optional; the picker offers only contacts at the chosen organization), stage (required, default New), value in USD (required, 0 or more, whole dollars), probability of close (0 to 100, whole numbers), close date (required), lost reason (optional, shown only when the stage is Lost).
- R16. Default probabilities: New 10%, Qualified 20%, Proposal 40%, Negotiation 60%, Won 100%, Lost 0%. When a deal's stage changes, its probability becomes the new stage's default. In the edit form, if the stage and the probability are both changed, the probability typed in is kept. A probability set by hand stays until the next stage change.
- R17. Expected revenue of a deal = value x probability. Totals of open value and expected revenue count only open deals (not Won or Lost).
- R18. **Activity:** type (Note, Call or Email), contact and/or deal (at least one), description (required), when it happened (date and time, default now), follow-up date (optional), done (only when there is a follow-up).
- R19. When a deal changes stage, whether on the pipeline, in the edit form or anywhere else, a stage-change entry is added by itself: "Moved from Proposal to Negotiation". Stage-change entries show in the deal's timeline and in recent activity. They can't be edited or deleted.
- R20. Moving a deal to Won or Lost sets its close date to today (decision 4).

### Deleting

- R21. Every delete asks first in a dialog that names the record and says what happens to linked records. The delete button is Raspberry.
- R22. Deleting an **organization** also deletes its contacts, its deals and all their activities. The dialog gives the counts: "This also deletes 3 contacts, 2 deals and 14 activities."
- R23. A **contact** who is the main contact on any deal can't be deleted. The dialog lists those deals, each a link, and offers no delete button. Deleting any other contact deletes the activities linked only to them. Activities also linked to a deal stay, without the contact.
- R24. Deleting a **deal** deletes its stage-change entries and the activities linked only to it. Activities also linked to a contact stay on that contact's timeline, without the deal.
- R25. Deleting an **activity** asks first too.

### Record pages

- R26. **Organization page:** header with name, industry, website (opens in a new tab) and notes. Then two panels: its contacts (name, job title, status) and its deals (name, stage, value, close date, late badge). Edit and Delete in the header. "New contact" and "New deal" buttons fill in this organization.
- R27. **Contact page:** header with name, status badge, job title, organization (link), email (mailto link) and phone. A panel of the deals where they're the main contact. A timeline of their activities. A "Log activity" button.
- R28. **Deal page:** header with name, stage, value, probability, expected revenue, close date (late badge if late), organization and main contact (links), and lost reason if Lost. A stage selector in the header changes the stage in place. A timeline of its activities and stage changes. A "Log activity" button.
- R29. **Timelines** show newest first, grouped by day. Each entry has an icon for its type, the description, when it happened, and the linked contact or deal if it isn't the page being viewed. A follow-up shows its date and a "Mark done" checkbox. Overdue follow-ups show in Raspberry. Notes, calls and emails have Edit and Delete in an entry menu.

### Pipeline

- R30. One column per stage, in order: New, Qualified, Proposal, Negotiation, Won, Lost. Each column header shows the stage name, the number of deals, the total value and the expected revenue.
- R31. Above the board: the total value and the expected revenue of all open deals.
- R32. A card shows the deal name, organization, value, probability (as a figure and a thin bar in the stage color), close date and main contact's initials. Late cards have a pale Raspberry background and the late badge in place of the initials. Clicking a card opens the deal page.
- R33. A card can be dragged to any position in any column, including a new position in its own column. It stays exactly where it was dropped, after a refresh and after a restart. Moving to another column changes the stage and probability (R16), adds the stage-change entry (R19) and, for Won or Lost, sets the close date (R20). Dropping on Lost asks for an optional reason (decision 8).
- R34. All the totals update as soon as the card is dropped, before the server replies. If the server fails, the card goes back and a message says the move wasn't saved.
- R35. Each open column ends with an "+ Add deal" button that opens the new deal form with the stage set to that column. The new card goes at the bottom of the column, just above the button.
- R36. Dragging also works with the keyboard (focus a card, Space to pick up, arrows to move, Space to drop).

### Dashboard

- R37. **Summary.** The dashboard opens with one or two plain sentences, built from the data: "This month you've won 3 deals worth $96,400 USD. There are 18 open deals worth $1,284,500 USD, with $420,500 USD expected. 2 follow-ups are overdue." The overdue part appears only when there are overdue follow-ups, in Raspberry. The wording handles one and none ("1 deal", "no deals yet"). Under it, a line of small facts: the win rate over the last 12 months (won / (won + lost), by count), the change in revenue won on last month, and the number of late deals.
- R38. **Last 12 months** chart, full width: revenue from Won deals per month as a line with a light fill, by close date, and below it, on the same months, the number of deals won and lost as grouped bars. The current month has a pale band behind it and its revenue labelled.
- R39. (Merged into R38.)
- R40. **Sales funnel:** for New, Qualified, Proposal, Negotiation and Won, the value that reached that stage (decision 5). Shown as left-aligned horizontal bars in the stage colors, with the value and the share of the first stage's value inside each bar, and between bars the share that carried on to the next stage.
- R41. **Pipeline by stage:** a thin horizontal bar under the summary, split into the four open stages by value, with each stage's name and value beside its part and the expected revenue in its tooltip. Clicking it opens the Pipeline.
- R42. **Follow-ups:** follow-ups not yet done, with three tabs giving their counts: Overdue (Raspberry), Today, and Next 14 days. The panel lists the overdue ones first, then "Coming up". Each shows the description, the linked contact or deal, and the date, with a checkbox to mark it done. A marked follow-up leaves the list at once.
- R43. **Recent activity:** the 10 newest activities and stage changes, as a vertical timeline with a dot in each type's color. Each says its type, links to its contact or deal, and says when ("Call on Priya Raman, 4 hours ago").
- R44. Every figure on the dashboard comes from the database when the page loads. It reflects any change made elsewhere, such as a deal marked Won or a new follow-up, without restarting.

### Sample data

- R45. When the database file doesn't exist, the backend creates it and loads the sample data. `npm run seed` does the same on purpose, after a backup (decision 2).
- R46. About 15 organizations across at least 6 industries (for example software, manufacturing, healthcare, retail, logistics, finance), 40 contacts across all three statuses, 30 deals across all six stages and 80 activities of all three types.
- R47. Deals won and lost are spread over the past 12 months, with more won than lost, so that both charts show something every month. Open deals close over the next 3 months, and 3 or 4 of them are late. Every deal has a stage history that's consistent with its stage, so the funnel works.
- R48. Follow-ups: some overdue, some due today, some in the next two weeks, and some done.
- R49. Names, companies and emails are made up and believable (emails at `example.com` domains). The generator uses a fixed random seed, with dates relative to the day of seeding, so each reset gives the same data shifted to today.

## Design

### Layout

- A white sidebar, 216 px wide, floating on the page background with 16 px around it, an 18 px radius and a soft shadow. At the top is a Midnight square mark with a Sea Green tick, then the wordmark "Accountable" in Instrument Sans and the tagline "Sales, in order." in Instrument Serif italic. Each nav item has an icon and, on the right, its count in JetBrains Mono (open deals for Pipeline, all records for the tables). Dashboard instead shows the number of overdue follow-ups in a Raspberry pill, when there are any. The current item has a pale Sea Green background (`#E0F8F1`), Midnight text and a Sea Green icon.
- The main area has the page background `#F0F4F5`. The dashboard starts with the date on the left and "New deal" and "Log activity" on the right, then the summary sentence at 32 px. Other pages start with a title (30 px, semibold, Midnight) and a short line under it, with their main button and figures on the right.
- Content sits in white panels with an 18 px radius and no outline, separated by a very soft shadow (`0 1px 2px rgba(7,59,76,.06), 0 4px 16px rgba(7,59,76,.05)`). There are no one-edge borders and no rules across the top of the page.
- Spacing is on a 4 px grid, with 20 px between panels.

### Type

- Instrument Sans for headings and body: 14 px body, 13 px table cells, 12 px labels in sentence case with a little letter-spacing.
- JetBrains Mono for numbers in tables, money, percentages, dates in tables and the numbers in the dashboard summary, with tabular figures so columns line up.
- Instrument Serif only for the tagline and the empty-state lines.
- The fonts are installed through `@fontsource` packages, so they work offline.

### Colors

| Use | Color |
|---|---|
| Primary button, focus ring, drop line | Sea Green `#06D6A0`, Midnight text |
| Current nav item | Pale Sea Green `#E0F8F1`, Midnight text |
| Ink | Midnight `#073B4C`; secondary text at 65% opacity |
| Links and info | Cerulean `#118AB2` |
| Late, overdue, delete, errors | Raspberry `#EF476F`, white text |

Stages are used on badges, pipeline column headers, the funnel and the pipeline bar:

| Stage | Color |
|---|---|
| New | Cerulean `#118AB2` |
| Qualified | Marigold `#FFC145` |
| Proposal | Coral `#F78C6B` |
| Negotiation | Midnight `#073B4C` |
| Won | Sea Green `#06D6A0` |
| Lost | Raspberry `#EF476F` |

Contact status: Lead is Marigold, Qualified is Cerulean and Customer is Sea Green. Activity type: Note is Midnight, Call is Coral and Email is Cerulean.

Badges are a pale tint of the color (about 15%) with text in a darker shade of the same color. Sea Green, Marigold and Coral are too bright for text, so text and thin chart lines in them use darkened shades that reach 4.5:1 contrast on white, for example `#057A5B`, `#8A5A00` and `#B4482A`. The final shades are checked with a contrast tool. Solid fills (bars, pills) use the brand colors as they are. Gradients appear only as the light fill under the revenue line.

### Charts

- Chart series follow the brand order: Sea Green, then Marigold, then Coral, then Cerulean, then Raspberry. In the won and lost chart, won is Sea Green and lost is Raspberry.
- There are no chart borders, the grid lines are faint horizontal lines only, and the axis labels are 12 px JetBrains Mono. Tooltips are white panels with a soft shadow.
- Money on axes is in short form (`$250K`). Tooltips show the full amount with USD.

### Dashboard arrangement

```
| Date                                   New deal | Log activity |
| Summary sentence (max ~980 px wide)                          |
| Small facts: win rate, change on last month, late deals      |
| Pipeline by stage (thin bar)                                 |
| Last 12 months: revenue line over won and lost bars (full)   |
| Sales funnel, 1.15fr | Follow-ups, 1fr | Recent activity, 1fr |
```

### Pipeline arrangement

Six white columns side by side, 16 px radius, with a soft shadow. The page scrolls sideways under 1440 px. Each column starts with a solid header block in its stage color (white text on Cerulean, Midnight and Raspberry; Midnight text on Marigold, Coral and Sea Green) giving the name, the count, the total value and the expected revenue ("Closed" for Won and Lost). Cards sit on a very pale grey (`#F6F9F9`), 11 px radius, with no shadow. A card being dragged turns white, tilts slightly and gains a deep shadow. A short Sea Green line shows where it will land. Open totals sit in two small white chips at the top right, beside "New deal".

### Forms and dialogs

- Add and edit forms open in a dialog with labels above the fields. Required fields are marked. Errors show under the field in Raspberry and in plain words ("Enter a name").
- Pickers for organization and contact are searchable comboboxes.
- Value is typed as a whole number with a `$` prefix and a `USD` suffix. Probability has a `%` suffix.
- Save is the primary button (Sea Green). Cancel is a plain text button. Escape closes the dialog.
- After a save or a delete, a short toast at the bottom right confirms it ("Deal saved"). Toasts have no exclamation marks.

### Words

Short labels, plain English: "New deal", "Log activity", "Mark done", "Delete organization". Empty states are one plain sentence, such as "No deals here yet."

## Architecture

### Repo layout

```
package.json          root npm scripts, workspaces: ["frontend", "e2e"]
pyproject.toml, uv.lock
backend/
  accountable/        FastAPI app: main.py, db.py (tables), api/, services/, seed.py
  data/               accountable.db and backups/ (git-ignored)
  tests/              pytest
frontend/             Vite + React + TypeScript
  src/                pages/, components/, api/, lib/ (formatting, stage config)
e2e/                  Playwright Test
```

### Backend

- FastAPI with uvicorn on `127.0.0.1:8000`. All routes are under `/api`. Pydantic models validate the requests and responses.
- SQLAlchemy Core tables. The engine turns on SQLite foreign keys (`PRAGMA foreign_keys=ON`) on every connection. Cascades are written in the service layer, in one transaction, so that the delete rules are explicit and tested.
- The database path comes from `ACCOUNTABLE_DB`, defaulting to `backend/data/accountable.db`. The tests set their own path.
- On startup, the app creates the tables if needed and seeds the database if it's new.

### Data model

| Table | Columns |
|---|---|
| organizations | id, name, website, industry, notes, created_at, updated_at |
| contacts | id, name, email, phone, job_title, organization_id (null, FK), status (`lead`/`qualified`/`customer`), created_at, updated_at |
| deals | id, name, organization_id (FK), contact_id (null, FK), stage, value (integer USD), probability (0-100), close_date, lost_reason, position (integer, order within its stage), created_at, updated_at |
| activities | id, type (`note`/`call`/`email`/`stage_change`), contact_id (null, FK), deal_id (null, FK), description, occurred_at, follow_up_date (null), done (bool), from_stage, to_stage (stage changes only), created_at, updated_at |

There are indexes on the foreign keys, on `(stage, position)` and on `follow_up_date`. A check constraint requires `contact_id` or `deal_id` on every activity.

### API

| Method and path | Purpose |
|---|---|
| `GET/POST /api/organizations`, `GET/PUT/DELETE /api/organizations/{id}` | CRUD. `GET {id}` includes its contacts and deals |
| `GET /api/organizations/{id}/delete-impact` | Counts of the contacts, deals and activities that will go |
| `GET/POST /api/contacts`, `GET/PUT/DELETE /api/contacts/{id}` | CRUD. `GET {id}` includes the organization, deals and timeline |
| `GET /api/contacts/{id}/delete-impact` | The deals blocking the delete, if any, and the activity count |
| `GET/POST /api/deals`, `GET/PUT/DELETE /api/deals/{id}` | CRUD. `GET {id}` includes the timeline |
| `POST /api/deals/{id}/move` | Body `{stage, index, lost_reason?}`. Sets the stage and position and applies R16, R19 and R20 in one transaction |
| `GET/POST /api/activities`, `PUT/DELETE /api/activities/{id}` | Notes, calls and emails. Stage changes are refused on PUT and DELETE |
| `PATCH /api/activities/{id}/done` | Mark a follow-up done or not done |
| `GET /api/dashboard` | All the dashboard figures in one response |

Tables load whole lists (the data is small) and search and sort in the browser. Errors return `{detail}` with a plain message the UI can show as it is: 404 for a missing record, 409 for a blocked delete or organization change, and 422 for invalid input.

Positions: moving a card renumbers the positions of the cards in the columns it left and joined, so that every column runs 0..n-1.

### Frontend

| Need | Library |
|---|---|
| Routing | React Router (`/`, `/pipeline`, `/deals`, `/deals/:id`, `/contacts`, `/contacts/:id`, `/organizations`, `/organizations/:id`) |
| Server data and optimistic updates | TanStack Query |
| Tables | TanStack Table |
| Charts | Recharts |
| Drag and drop | dnd-kit (`@dnd-kit/core`, `@dnd-kit/sortable`) |
| Dialogs, menus, comboboxes, toasts | Radix UI primitives, plus `sonner` for toasts |
| Forms | React Hook Form with Zod |
| Dates | date-fns |
| Icons | lucide-react |
| Fonts | `@fontsource/instrument-sans`, `@fontsource/instrument-serif`, `@fontsource/jetbrains-mono` |

Styling uses CSS modules with brand values as CSS variables in a single tokens file. Vite runs on `localhost:5173` and passes `/api` through to the backend.

Each table invalidates the related queries after a change, so the dashboard, the pipeline and the record pages always show the latest data.

### Commands

- `npm run dev`: starts uvicorn (through `uv run`) and Vite together with `concurrently`, and prints the address to open.
- `npm run seed`: backs up the database, then resets it to the sample data. `npm run seed -- --empty` resets it to an empty database (decisions 2 and 3).
- `npm test`: pytest, then Vitest, then Playwright. It fails if any one fails.

## Testing

- **Backend (pytest):** each endpoint, plus validation; the default probabilities and manual probabilities kept (R16); stage-change entries (R19); close dates on Won and Lost (R20); each delete rule (R22 to R24); the blocked organization change (decision 6); positions after moves; every dashboard figure against hand-built data; the seed's counts and coverage (R46 to R48).
- **Frontend (Vitest):** money, date and percentage formatting; late and overdue checks; the pipeline totals while a card is being dragged; form validation.
- **End to end (Playwright with installed Chrome, own database, starts the app itself):** one test per success criterion in `intent.md`, from the dashboard loading with sample data to dragging a card and refreshing. Every test fails on any browser console error.
- Before it's called done, a person uses every section and action in a real browser, as success criterion 8 asks.

## Success criteria

The success criteria are those in `docs/intent.md`, numbered 1 to 8. Each is covered by the requirements above and by at least one end-to-end test.
