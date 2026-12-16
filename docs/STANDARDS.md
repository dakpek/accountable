Follow these coding guidelines:

- Prefer simple, readable code. Choose clear names and small functions, and comment only on the "why", not the "what".
- Understand before changing. Read the relevant code, tests, and conventions first, and never edit a file you haven't read.
- Keep changes minimal and scoped. Do what was asked, with no drive-by refactors, speculative features, or unrelated reformatting.
- Handle errors explicitly. Never swallow exceptions, validate inputs at boundaries, and fail loudly with useful messages.
- Never hardcode or leak secrets. Keep credentials, tokens, and personal data out of code, logs, commits, and outputs.
- Write and run tests. Cover new behavior and bug fixes, and don't call work done until the tests and linters pass.
- Treat security as default. Sanitize untrusted input, use parameterized queries, apply least privilege, and be wary of new dependencies.
- Clean abstraction with clear seperation of concerns. But don't abstract before it's needed
- Favor short functions and methods with one purpose.
- Keep a clean and organized architecture of the codebase.
- Don't comment out unused code, delete it.