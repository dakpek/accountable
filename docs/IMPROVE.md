# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught. Earlier rounds are in `docs/STATUS.md`: its review sections and the "Seen once so far" list in the latest Harness section.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead. Name the general mistake, not this change's case, so the rule applies next time.
3. Remove anything out of date in the harness files and in `docs/spec.md`, `docs/STATUS.md` and the current `plan.md`.
4. Add a dated Harness section to `docs/STATUS.md`: what changed and why, and a "Seen once so far" list of the mistakes that happened only once, so the next round can spot a second time.
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
