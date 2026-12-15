# Plan: the Accountable MVP

How to build what `docs/spec.md` describes, for the intent in `docs/changes/mvp/intent.md`. Requirement numbers (R1 to R49) and decision numbers refer to the spec. Success criteria (SC1 to SC8) refer to the intent.

## Files that change

Nothing has been built yet, so almost every file is new. `README.md` is the course's guide and stays as it is.

### Repo root

| File | Change |
|---|---|
| `package.json` | New. Workspaces `frontend` and `e2e`. Scripts `dev` (concurrently: `uv run uvicorn` and Vite), `seed` (`uv run python -m accountable.seed`), `test` (pytest, then Vitest, then Playwright, carrying on if one fails, and failing if any did) |
| `package-lock.json` | New, generated |
| `pyproject.toml`, `uv.lock` | New. Python 3.12, FastAPI, uvicorn, SQLAlchemy, Pydantic; dev group with pytest and httpx |
| `.gitignore` | Add `backend/data/*.db`, `backend/data/backups/`, `node_modules/`, `frontend/dist/`, `e2e/test-results/`, `e2e/playwright-report/`, `.venv/` |
| `docs/STATUS.md` | Updated at the end of each phase. Gains a "How to run" section: `npm install`, then `npm run dev`, `npm run seed`, `npm run seed -- --empty`, `npm test` |
| `docs/changes/mvp/plan.md` | This file |

### Backend (`backend/`)

| File | Purpose |
|---|---|
| `accountable/__init__.py` | Package marker |
| `accountable/main.py` | FastAPI app, `/api` router, startup hook that creates tables and seeds a new database (R45), error handlers returning `{detail}` |
| `accountable/db.py` | Engine from `ACCOUNTABLE_DB` (default `backend/data/accountable.db`), `PRAGMA foreign_keys=ON` on connect, the four SQLAlchemy Core tables, indexes and the activity check constraint |
| `accountable/stages.py` | Stage order, open vs closed, default probabilities (R16) |
| `accountable/schemas.py` | Pydantic request and response models for every resource |
| `accountable/api/organizations.py` | Organization routes, including `delete-impact` |
| `accountable/api/contacts.py` | Contact routes, including `delete-impact` |
| `accountable/api/deals.py` | Deal routes, including `move` |
| `accountable/api/activities.py` | Activity routes, including `done` |
| `accountable/api/dashboard.py` | `GET /api/dashboard` |
| `accountable/services/organizations.py` | CRUD, delete cascade (R22) |
| `accountable/services/contacts.py` | CRUD, blocked delete (R23), blocked organization change (decision 6) |
| `accountable/services/deals.py` | CRUD, stage change rules (R16, R19, R20), organization change clears contact (decision 7), move and position renumbering (R33), delete (R24) |
| `accountable/services/activities.py` | CRUD, refuse edits to stage changes, mark done, timelines |
| `accountable/services/dashboard.py` | Summary, small facts, 12-month series, funnel from stage history, pipeline by stage, follow-ups, recent activity (R37 to R44) |
| `accountable/seed.py` | Sample data generator with fixed random seed and dates relative to today (R46 to R49); CLI with backup first and `--empty` (decisions 2, 3) |
| `data/.gitkeep` | Keeps the data folder in git |
| `tests/conftest.py` | Temporary `ACCOUNTABLE_DB` per test, test client, small data builders, a frozen "today" |
| `tests/test_*.py` | See [Proof](#proof) |

### Frontend (`frontend/`)

| File | Purpose |
|---|---|
| `package.json`, `vite.config.ts`, `tsconfig*.json`, `index.html` | Vite + React + TypeScript, `/api` proxy to `127.0.0.1:8000`, Vitest config |
| `src/main.tsx`, `src/App.tsx` | Fonts import, QueryClient, router, toaster |
| `src/styles/tokens.css` | Brand colors, darkened text shades, radii, shadows, spacing, fonts as CSS variables |
| `src/styles/global.css` | Reset, base type, tabular figures |
| `src/lib/format.ts` | Money (`$48,500 USD`, `$1.2M USD`, `$250K`), dates (`12 Dec 2026`), percentages, relative time |
| `src/lib/stages.ts` | Stage order, colors, default probabilities (mirror of the backend) |
| `src/lib/dates.ts` | Today, late, overdue, today, next 14 days, using the local date (R3) |
| `src/lib/pipeline.ts` | Pure functions: column totals, board totals, apply a move to the board state |
| `src/lib/schemas.ts` | Zod schemas for the four forms |
| `src/api/client.ts` | `fetch` wrapper that surfaces `{detail}` |
| `src/api/*.ts` | Query and mutation hooks per resource, with invalidation of related queries |
| `src/components/layout/` | Sidebar with counts and overdue pill, page header |
| `src/components/ui/` | Button, Badge (stage, status, type, late), Panel, Dialog, ConfirmDialog, Menu, Combobox, Field, SegmentedControl, EmptyState |
| `src/components/DataTable.tsx` | Shared TanStack Table with search, sort arrows, row menu, empty state (R7 to R10) |
| `src/components/forms/` | OrganizationForm, ContactForm, DealForm, ActivityForm |
| `src/components/Timeline.tsx` | Grouped by day, newest first, follow-up checkbox, entry menu (R29) |
| `src/components/DeleteDialogs.tsx` | Organization, contact (blocked state), deal and activity delete dialogs (R21 to R25) |
| `src/pages/Dashboard.tsx` + `src/components/dashboard/` | Summary, small facts, pipeline bar, 12-month chart, funnel, follow-ups, recent activity |
| `src/pages/Pipeline.tsx` + `src/components/pipeline/` | Board, Column, Card, LostReasonDialog |
| `src/pages/Organizations.tsx`, `OrganizationPage.tsx` | Table and record page |
| `src/pages/Contacts.tsx`, `ContactPage.tsx` | Table with status filter, record page |
| `src/pages/Deals.tsx`, `DealPage.tsx` | Table with late badge, record page with stage selector |
| `src/**/*.test.ts(x)` | See [Proof](#proof) |

### End to end (`e2e/`)

| File | Purpose |
|---|---|
| `package.json`, `playwright.config.ts` | `channel: "chrome"`, `webServer` that seeds a test database and starts backend and frontend on their own ports with `ACCOUNTABLE_DB` pointing at it |
| `fixtures.ts` | Shared fixture that fails a test on any console error or page error, and reseeds before each spec file |
| `tests/sc1-start.spec.ts` to `tests/sc7-look.spec.ts` | One spec per success criterion |

## Order of work

Each phase ends with its tests passing and `docs/STATUS.md` updated. Later phases rely on earlier ones, so they run in order.

### Phase 1: Skeleton and commands

1. Root `package.json`, `pyproject.toml`, frontend Vite app, empty `e2e` workspace, `.gitignore`.
2. FastAPI app with `GET /api/health`, Vite proxy, `npm run dev` with concurrently printing the address.
3. `npm test` wired to all three runners, each with one trivial passing test.
4. Check on a clean clone that `npm install` then `npm run dev` works with nothing else.

Done when: the browser shows a placeholder page that reads from `/api/health`, and `npm test` runs all three suites.

### Phase 2: Data model and services

1. `db.py` tables, indexes, check constraint, foreign keys pragma, `ACCOUNTABLE_DB`.
2. `stages.py`.
3. Services for organizations, contacts, deals and activities, with every rule: R16, R19, R20, R22 to R24, decisions 6 and 7, positions.
4. Pytest for each rule against the service layer.

Done when: every business rule has a passing test, with no HTTP yet.

### Phase 3: API

1. Pydantic schemas and routes for every endpoint in the spec's API table.
2. `delete-impact` endpoints and `move`.
3. Error handling: 404, 409, 422 with plain `{detail}` messages.
4. Endpoint tests, including validation.

### Phase 4: Sample data and reset

1. `seed.py` generator with a fixed seed, dates relative to today, consistent stage histories (R47).
2. Seed on startup when the database is new (R45).
3. `npm run seed` with a timestamped backup in `backend/data/backups/` and `--empty`.
4. Tests for counts and coverage (R46 to R48), the backup and the empty reset.

### Phase 5: Dashboard figures (backend)

1. `services/dashboard.py`: summary counts, win rate, month-on-month change, late deals, 12-month revenue and won/lost counts by close date, funnel from stage history (decision 5), pipeline by stage, follow-up buckets, 10 most recent entries.
2. Tests against small hand-built data with a frozen today, including month edges and the one/none wording inputs.

### Phase 6: Frontend foundation

1. Bundled fonts, `tokens.css`, global styles from the brand skill.
2. Layout shell: sidebar with icons, counts and overdue pill, routing for every path, page headers.
3. `lib/format.ts`, `lib/dates.ts`, `lib/stages.ts` with Vitest.
4. API client, query hooks and invalidation map.
5. UI primitives: buttons, badges, panels, dialogs, confirm dialog, menus, comboboxes, fields, toasts, empty states.

### Phase 7: Tables, forms and record pages

1. Shared `DataTable` (search, sort, row menu, empty state).
2. Organizations: table, form, page, delete with counts.
3. Contacts: table with status filter and counts, form (blocked organization change message), page with deals and timeline, delete with blocked state.
4. Deals: table with late badge, form (contact picker limited to the organization, warning on organization change, lost reason only for Lost, probability rule R16), page with stage selector and timeline, delete.
5. Activities: Log activity form from contact and deal pages and the dashboard, timeline with edit, delete and mark done.
6. Vitest for form validation.

### Phase 8: Pipeline

1. `lib/pipeline.ts` pure functions with Vitest (totals, applying a move).
2. Board with dnd-kit: six columns, sortable cards, drop line, drag styling, horizontal scroll under 1440 px.
3. Optimistic move through TanStack Query, rollback with a toast on failure (R34).
4. Lost reason dialog on drop to Lost (decision 8).
5. "+ Add deal" per open column, new card at the bottom (R35).
6. Keyboard dragging (R36).

### Phase 9: Dashboard UI

1. Date and actions row, summary sentence with one/none wording and the Raspberry overdue part, small facts.
2. Pipeline by stage bar with tooltips, linking to Pipeline.
3. Last 12 months chart in Recharts: revenue line with light fill over grouped won/lost bars, current month band and label.
4. Sales funnel bars with shares and carry-on shares.
5. Follow-ups panel with three tabs and mark done.
6. Recent activity timeline.
7. Match mockup B side by side and fix differences.

### Phase 10: End-to-end tests and review by eye

1. Playwright config, console error fixture, one spec per success criterion.
2. Run `npm test` from a clean state until green.
3. Walk through every section and action in Chrome as a salesperson would (SC8), checking each screen against the brand and mockup B, with the console open. Fix what is found.
4. Final `docs/STATUS.md`: what is done, how to run it, known gaps.

## Risks

| Risk | Effect | Mitigation |
|---|---|---|
| **R6 asks for a dark mode toggle, but the intent says light mode only and lists dark mode as out of scope** | Building it wastes time and contradicts the intent; skipping it fails the spec as written | Treat the intent as the authority: build light mode only, keep colors in tokens so dark mode is cheap later, and ask the user to correct R6 in the spec before Phase 6 |
| Drag and drop to any position, persisted exactly, with optimistic totals | The hardest part of the build; off-by-one positions, cards jumping back, totals out of step | Position logic in one backend function with thorough tests; `lib/pipeline.ts` as pure tested functions shared by the optimistic update; e2e test that drags within and across columns and refreshes |
| Keyboard dragging (R36) and the Lost dialog interrupting a drop | Easy to break the move flow | Use dnd-kit's keyboard sensor rather than custom code; the dialog only collects the reason and never cancels the move |
| Stage-change side effects applied in more than one place (pipeline, edit form, deal page selector) | Missing timeline entries or wrong probabilities in one path | All paths go through one service function; tests call it from each endpoint |
| Probability rule in the edit form (R16: stage and probability both changed keeps the typed value) | Ambiguous when only the probability field was touched | Client sends whether probability was edited; backend tests cover the four combinations |
| Funnel depends on stage history | Deals created or edited outside the move path, and seeded deals, could have no history | Every stage change, including creation, writes history; seed builds consistent histories (R47); test that every seeded deal's history ends at its stage |
| Dates and time zones | "Today", "late" and "overdue" differ between backend (UTC) and browser (local) around midnight | Close and follow-up dates stored as plain dates; the frontend decides late and overdue with the local date (R3); dashboard counts that depend on today take the client's date as a query parameter |
| Seed reset destroys real data | Lost work | Backup first and print the path (decision 2); test it |
| Cross-platform commands (Windows) | `npm run dev` or `seed` fails on Windows | Only npm scripts, `concurrently`, `uv run`, and Python for file work; no shell syntax in scripts |
| Tests touching the user's database | Real data changed | Every runner sets its own `ACCOUNTABLE_DB`; a guard in `conftest.py` and the Playwright config refuses the default path |
| E2E flakiness from drag and drop and charts animating | Red builds for no reason | Use Playwright's mouse steps with waits on network responses; turn off chart animation under test |
| Visual quality bar (SC7, SC8) cannot be proved by tests | "Done" with a dull or off-brand UI | Phase 9 step 7 and Phase 10 step 3 are required steps, checked against mockup B and the brand skill |
| Library weight (Recharts, Radix, dnd-kit, TanStack) | Slow start, version clashes | Pin versions in Phase 1, add each library in the phase that first needs it |

## Proof

`npm test` runs all of these and fails if any fails. All runners use their own database.

### Backend unit tests (pytest)

| File | What it proves |
|---|---|
| `test_db.py` | Foreign keys are on; an activity without contact and deal is refused; the database path comes from `ACCOUNTABLE_DB` |
| `test_organizations.py` | CRUD and validation (name required); `GET {id}` includes contacts and deals; delete-impact counts; delete removes contacts, deals and all their activities (R22) |
| `test_contacts.py` | CRUD and validation (status values, default Lead); delete blocked with the blocking deals listed (R23); delete of a free contact removes activities linked only to them and keeps shared ones without the contact; organization change blocked when main contact on old organization's deals (decision 6) |
| `test_deals.py` | CRUD and validation (value whole and 0 or more, probability 0 to 100, organization required, contact must belong to the organization); default probability on create; stage change sets the default probability; stage and probability changed together keeps the typed value; manual probability kept until the next stage change (R16); stage-change entry added from the edit form and the move endpoint (R19); Won and Lost set close date to today, moving back leaves it (R20); organization change clears a contact who doesn't work there (decision 7); delete removes stage changes and activities linked only to it and keeps shared ones (R24) |
| `test_move.py` | Move within a column and across columns; positions run 0..n-1 in both columns afterwards; index at top, middle, bottom and past the end; lost reason saved; one transaction (nothing changes on failure) |
| `test_activities.py` | CRUD and validation (description required, contact or deal required, done only with a follow-up); stage-change entries refused on PUT and DELETE; mark done and not done; timelines newest first |
| `test_dashboard.py` | Against hand-built data and a fixed today: this month's won count and value; open count, value and expected revenue (open stages only, R17); overdue count; win rate over 12 months; change on last month; late count; 12-month revenue and won/lost counts by close date, including empty months and month edges; funnel values including lost deals at their furthest stage; pipeline by stage; follow-up buckets (overdue, today, next 14 days, done excluded); 10 newest recent entries including stage changes |
| `test_seed.py` | Counts near 15/40/30/80; at least 6 industries; all statuses, stages and activity types present; won and lost deals in each of the last 12 months, more won than lost; 3 or 4 late deals; open deals close within 3 months; follow-ups overdue, today, upcoming and done; every deal's history ends at its stage; same seed gives the same data; emails at `example.com` domains |
| `test_seed_cli.py` | Reset makes a timestamped backup and prints its path; `--empty` gives empty tables; a new database is seeded on startup (R45) |
| `test_errors.py` | 404, 409 and 422 return `{detail}` with a plain message |

### Frontend unit tests (Vitest)

| File | What it proves |
|---|---|
| `lib/format.test.ts` | `$48,500 USD`, `$0 USD`, `$1.2M USD`, `$950K USD`, axis `$250K`; `12 Dec 2026`; percentages; relative times ("4 hours ago") |
| `lib/dates.test.ts` | Late (open and before today, not Won or Lost), overdue, due today, next 14 days, all with the local date |
| `lib/stages.test.ts` | Order, colors and default probabilities match the spec |
| `lib/pipeline.test.ts` | Column totals and expected revenue; board totals count open deals only; applying a move within and across columns gives the right order and totals; moving to Won or Lost removes the deal from open totals |
| `lib/schemas.test.ts` | Each form's validation and the plain error messages ("Enter a name") |
| `components/DataTable.test.tsx` | Search ignores case and matches linked names; sort and reverse with the arrow; empty and no-results states |
| `components/dashboard/Summary.test.tsx` | Sentence wording for many, one and none; overdue part only when there are overdue follow-ups |
| `components/forms/DealForm.test.tsx` | Contact picker limited to the organization; warning on organization change; lost reason shown only for Lost; probability follows the stage unless typed |

### End-to-end tests (Playwright, installed Chrome)

Each spec fails on any console error or page error. The app starts itself with its own seeded database.

| Spec | Success criterion | Steps |
|---|---|---|
| `sc1-start.spec.ts` | SC1 | Open `/`, land on the dashboard; every section in the sidebar shows sample data |
| `sc2-crud.spec.ts` | SC2 | For organizations, contacts (each status) and deals: add, search, sort both ways, edit, delete with confirmation; refresh and see the changes; restart the backend and see them again; run the seed and see sample data back |
| `sc3-links-and-deletes.spec.ts` | SC3 | Filter contacts by each status with correct counts; record pages show linked records; delete an organization and see the counts in the dialog and its contacts and deals gone; try to delete a main contact and see the blocking deals with no delete button |
| `sc4-pipeline.spec.ts` | SC4 | Drag a card to another column: stage and probability change on the board and in the Deals table; totals update before the response; drag within its own column and to the middle of another, refresh, positions kept; drop on Lost and give a reason; add a deal from a column and see it at the bottom at that stage; late cards and late table rows show the badge; keyboard move |
| `sc5-activities.spec.ts` | SC5 | Log a note, call and email with a follow-up on a contact and a deal; timeline newest first; change a stage and see "Moved from X to Y"; follow-up on the dashboard as upcoming or overdue; mark done and it leaves |
| `sc6-dashboard-figures.spec.ts` | SC6 | Compare the summary figures with values from `GET /api/dashboard`; mark a deal Won and add a follow-up, return to the dashboard and see the figures change |
| `sc7-look.spec.ts` | SC7 | Dashboard shows the line chart, bar chart, pipeline bar and funnel; bundled fonts load with the network offline; a screenshot of each page is saved for review |

SC8 is proved by a person, not a test: the walk-through in Phase 10, step 3, recorded in `docs/STATUS.md` with the date and anything found.
