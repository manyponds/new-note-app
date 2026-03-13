# Agent Workflow Rule

For changes inside `messy-notes`, finish each completed task by:

1. adding a new top entry to `CHANGELOG.md`
2. bumping `package.json` `version` to the same version
3. creating a git commit that includes only task-related files

Do not include unrelated dirty files. Skip the commit or version bump only if the user explicitly asks you to.
