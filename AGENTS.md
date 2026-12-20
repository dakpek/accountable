# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

Read `docs/spec.md` first. It describes the whole product as it stands, and it's the authority on what Accountable should do.

- `docs/changes/<branch name>/`: one folder per change, with its `intent.md` (what the change is for) and `plan.md` (how to build it). Read only the current change's folder, the one named after the current git branch. The others are history: don't read them
- `docs/TECH_STACK.md`: the stack
- `docs/STANDARDS.md`: the coding standards. Read it before writing or changing code, and follow it
- The brand skill (`.claude/skills/brand`): the look, for UI work
- `docs/STATUS.md`: what's done so far
- `.claude/agents/`: the `reviewer` subagent (reviews a branch with `docs/REVIEW.md`, read-only) and the `ui-check` subagent (checks the running app in the browser against the brand and the spec)

Update `docs/STATUS.md` when you finish a piece of work. Read the section you're changing first and edit it in place: no point made twice, and nothing the code no longer does. The same goes for `spec.md` and the current `plan.md` when a fix changes what they describe

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

## Checks

Run `npm run check` from the root before calling a piece of work finished. It checks formatting, lint, complexity, types and secrets, then runs every unit and end-to-end test with at least 80% unit test coverage. It carries on if one check fails, and exits with an error if any failed. Fix every failure without weakening a rule: if a rule doesn't suit the project, ask first.

- `npm run check:quick`: the same without the end-to-end tests, for use while working. CI runs only this, so run `npm run check` before a merge
- `npm run format`: fixes the formatting
- `npm test`: only the tests (pytest, Vitest, then Playwright)

To run one suite: `npm run test:api`, `npm run test:web` or `npm run test:e2e`. The tests use their own databases and ports, so `npm run dev` can stay running.

Hooks run some of this for you. Don't skip or work around them:

- Every commit formats the staged files, then runs lint, types and gitleaks (`lefthook.yml`)
- In Claude Code (`.claude/settings.json`), `npm run check:quick` runs when you finish a turn and sends a failure back to you once, and edits to `.env` are blocked: ask the user to make them
