# Plan: dark mode

Builds the dark mode described in `intent.md` and in `docs/spec.md` (decisions 12 to 14, R50 to R52, the Colors tables and success criterion 9).

The approach: first move every color into `tokens.css` while light mode stays pixel for pixel the same, then add the dark values under `[data-theme="dark"]`, then add the button that sets that attribute. No new dependencies.

## Files that change

### Frontend

| File | Change |
|---|---|
| `frontend/index.html` | A short inline script in `<head>` reads `accountable-theme` from local storage and sets `data-theme="dark"` on `<html>` before anything draws (R51). It loads `tokens.css` with a blocking `<link>`, so the dark page background is there on first paint |
| `frontend/src/styles/tokens.css` | The single home of every color. New tokens for the colors now written elsewhere (stage, status and type swatches, chart colors, the sidebar mark, the overlay, hover shades, raised surfaces, text on solid fills). Light values stay exactly as they are. A new `[data-theme="dark"]` block overrides the colors and shadows with the dark values from the spec, and sets `color-scheme` so scrollbars and native date fields follow. The header comment no longer says "light mode only" |
| `frontend/src/styles/global.css` | Stops importing `tokens.css`, which `index.html` now loads. Otherwise unchanged |
| `frontend/src/lib/stages.ts` | The swatches point at tokens (`var(--stage-negotiation)` and so on) instead of hex values, so badges, column headers, the funnel, the pipeline bar, timelines and recent activity follow the mode without any changes of their own |
| `frontend/src/lib/theme.ts` (new) | `saveTheme()`, `applyTheme()`, `currentTheme()` and `useTheme()`, which keeps the button and the toasts (sonner's `theme`) in step with the attribute on `<html>`. A failed save is caught and reported with `console.warn`; the button still works for the visit (R51). Reading the saved mode is the inline script's job only, so there's one copy of it |
| `frontend/src/components/layout/ThemeToggle.tsx` (new) | The sidebar button (R50): a lucide moon and "Dark mode", or a sun and "Light mode", with `aria-pressed` saying whether dark mode is on |
| `frontend/src/components/layout/Sidebar.tsx` | Renders `ThemeToggle` at the bottom. The mark's tick color comes from a token instead of `#06D6A0` |
| `frontend/src/components/layout/layout.module.css` | Pins the button to the bottom of the sidebar. Mark colors from tokens. `#fff` replaced with a token |
| `frontend/src/components/dashboard/RevenueChart.tsx` | The color constants become token references. Gradient stops use `style={{ stopColor }}` so that `var()` works for sure |
| `frontend/src/App.tsx` | The toaster's colors use tokens (`--ink`, `--raised`) instead of `--midnight`, and its `theme` comes from `useTheme()`, so toasts follow the mode |
| `frontend/src/components/ui/ui.module.css` | Its hard-coded colors (`#05c895`, `#fafcfc`, `#b02248`, `#e8eef0`, the overlay, several `#fff`) become tokens |
| `frontend/src/components/DataTable.module.css`, `Timeline.module.css`, `pipeline/pipeline.module.css`, `dashboard/dashboard.module.css` | Their hard-coded colors become tokens |
| Any module that uses `var(--midnight)` or `var(--panel)` for the wrong job | Split by meaning: `--ink` for text, `--on-bright` for Midnight text on bright fills, `--panel` and `--raised` for surfaces, `--on-strong` for white text on Cerulean and Raspberry. This is found by an audit in phase 1 |
| `frontend/src/lib/stages.test.ts` | Asserts the token names in place of hex values |
| `frontend/src/lib/theme.test.ts` (new) | See Proof |
| `frontend/src/components/layout/ThemeToggle.test.tsx` (new) | See Proof |
| `frontend/src/styles/tokens.test.ts` (new) | See Proof: contrast and completeness of the tokens |
| `frontend/src/styles/colors.test.ts` (new) | See Proof: no color values outside `tokens.css` |

### End to end

| File | Change |
|---|---|
| `e2e/tests/sc9-dark-mode.spec.ts` (new) | See Proof. Also saves `dashboard-dark.png` and `pipeline-dark.png` to `e2e/screenshots/`, next to the light ones that sc7 saves |

### Docs

| File | Change |
|---|---|
| `docs/changes/dark-mode/` | The four screenshots: `dashboard-light.png`, `dashboard-dark.png`, `pipeline-light.png`, `pipeline-dark.png` |
| `docs/spec.md` | Already updated. Only touched again if building it turns up a value that doesn't work, and then before the code |
| `docs/STATUS.md` | Notes dark mode as done |

Nothing changes in the backend.

## Order of work

### Phase 0: light-mode baseline

1. With the sample data freshly loaded, run a temporary Playwright spec (not committed) that takes `toHaveScreenshot` baselines of every page in light mode: the dashboard, the pipeline, the three tables, the three record pages, a deal form dialog, a delete dialog, an open menu and a toast. The browser clock is fixed, so dates don't drift. Baselines go to the scratchpad.
2. Phases 1 to 3 must finish on the same day as the baseline, because the sample data's dates are relative to the day it's loaded (decision 11).

### Phase 1: every color in tokens, light mode unchanged

1. Audit: list every hex, `rgb()` or `rgba()` value and every named color outside `tokens.css`, and every `var(--midnight)` or `var(--panel)` that means text or a fill rather than a surface.
2. Add a token for each of them to `tokens.css`, with the exact light value it has today.
3. Point `stages.ts`, `RevenueChart.tsx`, `Sidebar.tsx`, `App.tsx` and the CSS modules at the tokens. Split the tokens that do two jobs by meaning.
4. Move the `tokens.css` load to `index.html`.
5. Add `colors.test.ts` and update `stages.test.ts`.
6. Rerun the phase 0 spec: zero pixel difference on every screen. Run `npm run check:quick`.

### Phase 2: dark values

1. Add the `[data-theme="dark"]` block with the spec's dark values: surfaces, ink, links, error text, the dark tints and light text shades, Sea Mist for Negotiation and Note (decision 13), the `#0B2B36` raised surface (decision 14), no panel shadow, a darker dialog overlay, `color-scheme: dark`.
2. Add `tokens.test.ts`, which checks the contrast of every text token against each surface it sits on, in both modes.
3. Set `data-theme="dark"` by hand in the browser and go through every screen. Fix any gaps in tokens rather than adding overrides in components.

### Phase 3: the button and remembering the choice

1. Write `theme.ts` and its tests.
2. Add the inline script to `index.html`, using the same key and values as `theme.ts`.
3. Write `ThemeToggle` and its tests. Add it to the bottom of the sidebar.
4. Rerun the phase 0 spec in light mode. The only difference allowed is the new button in the sidebar. Run `npm run check:quick`.

### Phase 4: proof

1. Write `sc9-dark-mode.spec.ts`. Run `npm run test:e2e`.
2. Copy the four screenshots into `docs/changes/dark-mode/`.
3. Use the app in a real browser in both modes, the way a salesperson would (SC8): drag cards, open every kind of dialog, menu and combobox, mark a follow-up done, cause an error toast, and reload in dark mode with network throttling to check there's no flash. The console must have no errors.
4. Run `npm run check`. Update `docs/STATUS.md`.

## Risks

| Risk | What we do about it |
|---|---|
| **Light mode changes by accident** while colors move into tokens (a hover shade rounded, a `#fff` turned into the wrong token) | Phase 0 baselines and a zero-pixel-difference rerun after phases 1 and 3, before any dark values exist |
| **One token doing two jobs.** `--midnight` is used both as text and as a fill, and `#fff` both as a surface and as text on fills. In dark mode, text would vanish or surfaces would glow white | The phase 1 audit splits them into `--ink`, `--on-bright`, `--on-strong`, `--panel` and `--raised`. Phase 2 goes through every screen by eye |
| **`var()` in Recharts' SVG attributes.** Chrome resolves `var()` in presentation attributes such as `fill` and `stroke`, but gradient stops and some Recharts props are less certain | Gradient stops use `style`. The phase 1 pixel diff catches any color that doesn't resolve (it would draw black). If an attribute fails, pass the color through `style` or a CSS module class instead, never through a second copy of the value |
| **A flash of light mode on load.** In development, Vite injects CSS from JavaScript, after the first paint | `tokens.css` comes from a blocking `<link>` in `index.html`, and the inline script sets `data-theme` before it. Checked by eye with throttling in phase 4, as an automated test can't see the first paint reliably |
| **The inline script and `theme.ts` drift apart** (key name, values) | Both use `accountable-theme` with `light`/`dark`. `theme.test.ts` asserts the key and values, and the sc9 test sets the stored value directly before load, which proves the inline script reads the same key |
| **Local storage throws** (blocked storage, private windows) | The inline script catches a failed read, warns and leaves light mode (end-to-end tested). `theme.ts` catches a failed save and warns (unit tested) |
| **Portalled content** (Radix dialogs, menus, comboboxes, the dnd-kit drag overlay, sonner toasts) renders outside the app's root | The attribute goes on `<html>`, so portals inherit the tokens. Checked by eye in phase 2 and covered by the dialog step in sc9 |
| **Panels hardly stand out.** Black panels on `#04232E` are only 1.3:1 apart, with no shadow | This is the brand's choice. Judged by eye in phase 4. If it looks flat, raise it with the user rather than adding outlines (the brand forbids them) |
| **Negotiation looks neutral** in Sea Mist, the same as body text | Agreed in the intent (decision 13). The Negotiation column header stays a solid block with Midnight text, so the board still reads |
| **Existing tests assert hex values** | Changed to assert the tokens, with the same coverage. `tokens.test.ts` then checks the values themselves |
| **Coverage drops** below 80% when new files arrive | Every new module comes with its tests in the same phase |

## Proof

### Unit tests (Vitest)

`frontend/src/lib/theme.test.ts`

- `saveTheme()` stores `dark` or `light` under `accountable-theme`.
- When saving throws, it warns and doesn't throw.
- `applyTheme()` sets `data-theme="dark"` on `<html>` for dark, and removes it for light.
- `useTheme()` follows the attribute when it changes.

`frontend/src/components/layout/ThemeToggle.test.tsx`

- In light mode it shows "Dark mode" with `aria-pressed="false"`.
- Clicking it turns on dark mode, saves the choice, and changes to "Light mode" with `aria-pressed="true"`. Clicking again goes back.
- It starts in dark mode when `<html>` already has `data-theme="dark"`, as the inline script leaves it.
- It works with Enter and Space.
- Text typed in an open form is still there after switching (R50).

`frontend/src/App.test.tsx` (extended)

- The button is in the sidebar on the dashboard, a table page, a record page and the missing-record page.

`frontend/src/styles/tokens.test.ts` (reads `tokens.css`)

- Every token in the dark block also exists in `:root`, so there are no dark-only names.
- In light mode, every text token reaches 4.5:1 on white. In dark mode, every text token reaches 4.5:1 on `#04232E`, on black and on `#0B2B36`.
- Badge text reaches 4.5:1 on its tint in both modes.
- In dark mode, Midnight text on the Sea Mist Negotiation header reaches 4.5:1.
- The light values match the spec's Colors table, which guards the intent's "light mode looks exactly as it does today".

`frontend/src/styles/colors.test.ts`

- No `.ts`, `.tsx` or `.css` file under `frontend/src`, apart from `tokens.css` and tests, contains a hex, `rgb()`, `rgba()`, `hsl()` or named color value.

`frontend/src/lib/stages.test.ts` (updated)

- Each stage, status and type swatch points at its own token.

### End-to-end tests (Playwright)

`e2e/tests/sc9-dark-mode.spec.ts`

- **SC9: opens in light mode.** In a fresh browser, `<html>` has no `data-theme`, the page background is `#F0F4F5`, and the button says "Dark mode".
- **SC9: the button switches every page and is remembered.** Click the button on the dashboard. The page background turns `#04232E` and panels turn black. Then reload, and visit the pipeline, the deals table, a deal page and a missing record: all are still dark, and the button says "Light mode" on each. Switch back and reload: light again.
- **SC9: opens in light mode when the browser can't read storage**, with a warning in the console, and the button still works.
- **SC9: a saved choice applies on load.** Set `accountable-theme` to `dark` before the first visit. The page opens dark. This proves the inline script reads the same key as the app.
- **SC9: charts, dialogs and messages follow the mode.** In dark mode, the chart's grid and axis labels use the dark tokens. A deal form dialog opens on black with Sea Mist text, and a toast after saving uses the dark surface. The Negotiation column header is Sea Mist.
- **SC9: screenshots.** Saves the dashboard and the pipeline in dark mode to `e2e/screenshots/`.
- Like every end-to-end test, each fails on any console error.

The existing sc1 to sc7 tests keep passing unchanged, which shows that light mode still works.

### Other checks

- **Light mode unchanged:** the phase 0 baselines show no pixel difference after phase 1, and only the new button after phase 3.
- **Screenshots** of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/` (intent success criterion 3).
- **SC8:** the browser walkthrough in both modes from phase 4.
- **`npm run check` passes** (intent success criterion 1).
