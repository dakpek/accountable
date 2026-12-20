# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
  - Nothing fails silently. A failure is shown to the person, or, where the spec gives a fallback, the fallback runs and the console gets a `console.warn`.
  - When the same logic lives in more than one place (a link built on two pages, a value read by an inline script and by a module), check every copy, and check that the tests run the copy the app uses.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches spec.md and plan.md:** the change does what those documents say, with nothing missing and nothing extra. `plan.md` is the one in the current change's folder, `docs/changes/<branch name>/`.
- **Code the spec doesn't describe:** flag any code whose behavior `docs/spec.md` doesn't describe.
- **Coding standards:** the change follows `docs/STANDARDS.md`.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report five top priority nits per review into the merge. 