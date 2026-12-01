# Downstream Application Isolation Rule

- Never reference, mention, or include any downstream consuming application, client project, or internal consumer name anywhere in this repository (`packages/*`, `apps/*`, `scripts/*`, `tests/*`, `.agents/*`, `AGENTS.md`, `README.md`, `CHANGELOG.md`, commit messages, pull requests, or release notes).
- Downstream applications depend on `jenni-core`, `jenni-vue`, and `jenni-react`; this framework must remain 100% generic, self-contained, and upstream-clean.
- When translating requirements or bug reports submitted from a downstream app, extract only the generic UI problem, public API, tokens, accessibility contract, and acceptance tests — stripping all downstream file paths, view names, and project names.
