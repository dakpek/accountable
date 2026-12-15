# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- The brand skill (`.claude/skills/brand`): the look, for UI work
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Tests

Run `npm test` from the root before calling a piece of work finished. It runs every unit and end-to-end test (pytest, Vitest, then Playwright), carries on to the next suite if one fails, and exits with an error if any failed. Fix every failure.

To run one suite: `npm run test:api`, `npm run test:web` or `npm run test:e2e`. The tests use their own databases and ports, so `npm run dev` can stay running.
