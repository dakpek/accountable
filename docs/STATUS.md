The MVP described in `docs/changes/mvp/plan.md` is built: all ten phases are done and every test in the plan's Proof section passes.

## Done

- Intent and plan in `docs/changes/mvp/`, and the spec (mockup B chosen) in `docs/spec.md`.
- Phase 1: npm workspaces (`frontend`, `e2e`), uv project, `npm run dev`, `npm test` running pytest, Vitest and Playwright.
- Phase 2: SQLite tables (SQLAlchemy Core), stages, and services with every business rule (R16, R19, R20, R22 to R24, decisions 6 and 7, positions).
- Phase 3: JSON API under `/api` with plain `{detail}` errors (404, 409, 422).
- Phase 4: sample data generator (fixed seed, dates relative to today), seeding of a new database on startup, `npm run seed` with a backup and `--empty`.
- Phase 5: dashboard figures at `GET /api/dashboard?today=YYYY-MM-DD`.
- Phase 6: app shell, sidebar with counts, design tokens, shared UI (buttons, badges, dialogs, menus, fields, searchable pickers).
- Phase 7: Organizations, Contacts and Deals tables (search, sort, status filter), record pages, forms with plain-language errors, delete dialogs (organization counts, blocked contact).
- Phase 8: pipeline board with drag between and within columns (mouse and keyboard), totals that update before the save, a Lost reason dialog, Late badges.
- Phase 9: dashboard as in mockup B: written summary, pipeline bar, 12-month chart (revenue line over won and lost bars), funnel, follow-ups, recent activity.
- Phase 10: Playwright specs `sc1` to `sc7`, which fail on any console error. A clean copy starts with `npm install` and `npm run dev`.
- Docs reorganized for future changes: `docs/spec.md` describes the whole product as it stands, and each change has its own folder, `docs/changes/<branch name>/`, with its intent and plan. No code changed.
- `npm run check` and `npm run check:quick`: formatting, lint, complexity, types, secrets and tests with at least 80% unit test coverage, plus `npm run format`. Everything they found is fixed: the long functions are split up, and the frontend's unit tests went from about 35% coverage to over 90%. No behavior changed.
- Hooks: a lefthook pre-commit hook (format, lint, types, gitleaks), and two Claude Code hooks in `.claude/hooks/` that run `npm run check:quick` at the end of a turn and block edits to `.env`.
- CI: `.github/workflows/ci.yml` scans for secrets, then runs `npm run check:quick`, on every push to any branch. It leaves out the end-to-end tests, so `npm run check` on your computer is the only run of them.
- Subagents in `.claude/agents/`, both on Sonnet: `reviewer` reviews a branch with `docs/REVIEW.md`, and a hook (`.claude/hooks/read-only-bash.mjs`) lets it run only shell commands that read. `ui-check` opens each page in both modes with the Playwright MCP server, saves screenshots to `.playwright-mcp/` (ignored by git, and set as the server's output folder in `.mcp.json`) and reports anything off-brand or broken, without changing code or data.
- `docs/IMPROVE.md`: how to improve the harness at Deploy, after the review fixes and before the merge. `AGENTS.md` points to it.

## Dark mode, 19 December 2026

Built as in `docs/changes/dark-mode/plan.md`.

- Every color is a token in `frontend/src/styles/tokens.css`: light values on `:root`, dark values under `[data-theme="dark"]`. `colors.test.ts` fails on any color written elsewhere, and `tokens.test.ts` checks the contrast of every text token in both modes and the spec's values.
- `index.html` loads `tokens.css` with a blocking `<link>`, and a short inline script applies the saved mode (`accountable-theme` in local storage) before the first paint, warning in the console if storage can't be read. `tokens.css` paints the page color on `<html>`, so the saved mode is on screen before the app's JavaScript and CSS arrive. Checked with the app's script blocked: the page is `#04232E` in dark mode. Without it, a slow load in dark mode showed the browser's own dark grey first.
- `src/lib/theme.ts` saves and applies the mode, and `useTheme()` keeps the button and the toasts (sonner's `theme`) in step with it.
- The "Dark mode" / "Light mode" button sits at the bottom of the sidebar (`ThemeToggle`).
- Light mode was checked against screenshots taken before the change: no pixel difference after the colors moved into tokens, and after the button arrived only the button differs, apart from 1 to 6 pixels of antialiasing per page, each changed by 4 levels out of 255 or less.
- SC8 walk-through in Chrome in both modes, with the console open: drags to another column and to Lost, the Lost reason dialog, comboboxes, form errors, the date field, marking a follow-up done, the chart tooltip and a refused save. No console errors.
- `colors.test.ts` normalises paths, so it also runs on Windows, and skips comments without skipping the rest of a line after a URL.
- The select's chevron is an image, which can't read a `var()`, so each mode has its own `--chevron` token.
- `e2e/tests/sc9-dark-mode.spec.ts` covers success criterion 9, including opening in light mode when storage can't be read. Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

## Harness, 20 December 2026 (after the dark mode review)

Each mistake below happened a second time on the dark mode change, so each now has a rule:

- Logic in two places with only one copy fixed or tested (third review: website links; dark mode: `readTheme()` tested while the inline script did the reading). `docs/REVIEW.md` now asks for every copy to be checked, and for the tests to run the copy the app uses.
- Failures that say nothing (second review: stuck saves and unchecked deletes; dark mode: silent `catch` blocks). `docs/REVIEW.md` now says nothing fails silently.
- Docs out of step with the code (second review: `plan.md` on `npm test`; dark mode: a repeated `STATUS.md` point and a `plan.md` naming a removed function). `AGENTS.md` now says to edit these docs in place when a fix changes what they describe.

Seen once so far. If one happens again, give it a rule or a check:

- Code that only works on one system: `colors.test.ts` compared paths with `/`, which fails on Windows. CI runs on Linux only, so adding Windows to CI would catch it.
- A library left on its own theme: sonner's toasts didn't get the mode.
- A check in a test that can miss what it looks for: the color scan cut a line at the `//` in a URL.
- A design exception that wasn't written down: faint text below 4.5:1, now in the spec.

## SC8 walk-through, 15 December 2026

Every section and action was used in Chrome with the console open: dashboard, pipeline drags (to another column, within a column, to Lost), the tables and record pages, every form and delete dialog, error states, and the app with an empty database. What was found and fixed:

- A drag onto the first card of a neighboring column could flip the card between the two columns until React stopped it. The board now finds the column under the pointer before the nearest card.
- The 12-month chart was two stacked charts. It is now one chart, with the current-month band and label through both parts, as in mockup B.
- The follow-ups panel showed every upcoming item. It now shows the first four, with a link to the rest.
- Sample data put emails on closed deals months after they closed. Activity on a closed deal is now dated while it was open (with a test).
- A link to a deleted record showed "Loading..." while the request was retried. Missing records are no longer retried.
- Dialogs opened with focus on the close button. Focus now starts on the first field, or on Cancel in a delete dialog.

## Comparison with mockup B, 15 December 2026

The dashboard and pipeline were compared with the mockup at 1440 px. Fixed: New and Lost headers and red badges use the brand's Cerulean and Raspberry; the chart has its "deals" label, smaller bars, and a band that holds the month's label; the three bottom panels are the same height; the pipeline bar no longer cuts off a stage's value; columns are at least 780 px tall, take drops anywhere, and keep "+ Add deal" under the last card; a dragged card is white; Pipeline and Deals icons follow the mockup.

Kept on purpose: the pipeline bar (R41), ten recent entries (R43), links slightly darker than Cerulean for legibility, and a sidebar that stays in view instead of running the full page height.

## Review against `docs/REVIEW.md`, 15 December 2026

Status: all fixed the same day. `npm test` is green: 122 pytest, 58 Vitest, 25 Playwright.

Important:

1. Clicking Lost on a deal that is already Lost asked for a reason, then discarded it. Choosing the current stage now does nothing; the reason is changed with Edit.
2. A new deal created as Won or Lost kept a close date a month ahead, so it was missing from this month's figures. The form now sets today for Won and Lost, unless a date is typed.
3. The `git push` confirmation rule in `.claude/settings.json` was misspelled (`Bas`), so it never applied. Corrected.
4. With a relative `ACCOUNTABLE_DB`, `npm run dev` and `npm run seed` used different files. A relative path now starts at the repo root for every command.

Spec conflict: R6 asked for a dark mode toggle, which the intent rules out. R6 then said light mode only. Dark mode has since been added as its own change (19 December 2026).

Nits:

1. Changing the stage in the deal form and changing it back lost a probability set by hand (R16). It is now restored.
2. Following a deal link from a blocked organization change left the contact form open over the deal. The form now closes.
3. A very large deal value failed with a server error instead of a plain message. Values are now limited to $1,000,000,000,000 USD.
4. An activity logged in the same minute as a stage change could show below it in the timeline. Activities now keep their seconds.
5. The follow-ups "more" link counted today's items but opened a tab without them. It now shows the whole list in place.

## Second review against `docs/REVIEW.md`, 15 December 2026

Status: all fixed the same day, each code fix with a test. `npm test` is green: 123 pytest, 62 Vitest, 27 Playwright.

Important:

1. When the computer lost its connection, every save and page load paused without an error, even though the server is local. Forms stayed on "Saving...", moved cards looked saved, and a refresh lost the changes (R4, R5, R34). Requests no longer wait for an internet connection.
2. If the counts of linked records couldn't be loaded, an organization could still be deleted without the dialog saying what goes with it (R22). The contact dialog had the same gap. Delete now stays off until the linked records are known, and the dialog says if they can't be checked.

Nits:

1. A website such as `httpie.io`, which starts with "http" but has no `http://`, opened a page inside the app. It now opens the website.
2. A number sent to the API for a text field failed with a 500 instead of a plain 422 message. It now says, for example, "Name must be text".
3. A link such as `/deals/abc` said "Deal must be a whole number" instead of saying the deal doesn't exist. Contact and organization links had the same problem. All three now say the record doesn't exist.
4. `docs/plan.md` said `npm test` stops at the first failure. It carries on to the next suite, as `AGENTS.md` says. The plan is corrected.

Also fixed: the SC3 record pages test sometimes failed, because it could check the page before or after the deal had loaded. It now waits for the deal and looks in its header.

## Third review against `docs/REVIEW.md`, 15 December 2026

Status: all fixed the same day, each with a test. `npm test` is green: 123 pytest, 64 Vitest, 29 Playwright.

Important:

1. In the deal form, changing the organization and changing it back removed the main contact, and the warning disappeared, so saving lost the contact silently (decision 7). Picking a third organization also hid the warning. The contact now comes back with their organization, and the warning stays until then.
2. Opening a pipeline card with Enter also started a keyboard drag, which swallowed the next Space, Enter or Tab on the deal page (R36). Only Space picks a card up now.
3. The Organizations table still opened a website such as `httpie.io` as a page inside the app. The second review's fix had only reached the organization's own page. Both now build the link the same way.

Nits:

1. When two follow-ups were ticked quickly on the dashboard and the server refused both, only one came back. The other looked done. Each one is now undone on its own.
2. When a move to Lost failed, the dialog asking for a reason stayed open and still said the deal was Lost. It now closes.
3. Amounts from $999,500 to $999,999 showed as "$1000K USD" in short form. They now show as "$1M USD".

## Known gaps

- White text on Cerulean and Raspberry follows the brand, but at about 4:1 and 3.6:1 it is below the 4.5:1 usually advised for small text.

- Opening a link to a deleted record logs the browser's own "404 (Not Found)" line in the console. The page shows a plain message, and the app can't hide the browser's line.
- `npm install` reports that the `fsevents` install script was blocked. It is optional and nothing needs it.

## Notes

- The sample data has 36 deals, not 30: the plan asks for won and lost deals in each of the last 12 months with more won than lost (25 closed), and the pipeline needs open deals at every stage.
- Creating a deal writes an "Added at New" entry to its timeline, so every deal has a full stage history for the funnel.
- The end-to-end tests run their own backend (port 8100) and Vite server (port 5180) on `e2e/.data/e2e.db`, so `npm test` works while `npm run dev` is running. Screenshots of each page are saved to `e2e/screenshots/` for review.

## How to run

Needs uv and Node 24.15 or later (`.nvmrc` pins 26: run `nvm install` in the project folder, and in each new terminal `nvm use`).

```
npm install
npm run dev            # backend on 127.0.0.1:8000, app on http://localhost:5173
npm run seed           # back up the database, then reset it to the sample data
npm run seed -- --empty  # back up, then reset to an empty database
npm test               # pytest, then Vitest, then Playwright (uses its own database)
```

The database is `backend/data/accountable.db` (set `ACCOUNTABLE_DB` to use another file; a relative path starts at the repo root). Backups go to `backend/data/backups/`.
