# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section. The toggle is an icon button with a label ("Dark mode" or "Light mode") pinned to the bottom of the sidebar, so it sits in the same place on every page.

## Constraints

- Light mode stays the default, and the app remembers the choice in the browser's storage, not the database: it's a display preference, not business data. The saved mode applies before the first paint, so there's no flash of light mode.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Dark mode follows the brand skill: page background `#04232E`, black panels and cards, Sea Mist `#CDD8DB` ink. Wherever Midnight `#073B4C` is used as a color (the Negotiation stage, the Note activity type, the sidebar mark), dark mode uses Sea Mist instead, so it doesn't vanish into the background.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
