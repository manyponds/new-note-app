# messy-notes Claude Instructions

Use the root project guidance plus these repo-local rules for work inside `messy-notes`.

## Workflow Rule

After every completed change in this git repo:

1. Update `CHANGELOG.md` with a new top entry that includes:
   - the new version number
   - the date
   - a concise description of the change
2. Bump `package.json`'s `version` to match the new changelog version.
3. Create a git commit for the change.

Commit discipline:
- Commit only the files relevant to the task.
- Do not include unrelated dirty files in the commit.
- Use a concise commit message that matches the shipped change.

Exceptions:
- If the user explicitly says not to commit, do not commit.
- If the user explicitly says not to bump the version or changelog, follow that instruction.
