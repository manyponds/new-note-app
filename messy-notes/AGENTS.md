# Messy Notes Agent Instructions

These instructions apply only inside `messy-notes/`.

## Read First

Before making changes, read these in order:

1. `messy-notes/AGENTS.md`
2. `messy-notes/CONTEXT.md`
3. `messy-notes/CHANGELOG.md`

Older planning docs under `ignore-planning/` are archival context only. Do not treat them as the current product spec unless the user explicitly asks to revisit them.

## Living Docs Rule

The files below are living context, not static docs:

- `messy-notes/AGENTS.md`
- `messy-notes/CONTEXT.md`
- `messy-notes/README.md`

If you materially change product behavior, information architecture, key UX rules, file structure, or current priorities inside `messy-notes/`, update the relevant context docs in the same task.

Keep updates concise and factual:

- update only what changed
- do not duplicate the full planning docs
- do not rewrite history or add speculative future ideas as if they are decided
- keep AI-deferred notes accurate when priorities change

## Current Priority

- Prioritize UI/UX and backend/state consistency.
- Treat old PARA/planning-era requirements as stale unless the user restates them.
- Current active backlog:
  - sort and manual ordering in list views
  - drag/reorder for workspaces, items, and folders
  - drag-on-top to nest into an item/folder, drag-between to reorder
  - AI upgrades only for current gaps: updating existing items, source ranges, coverage/highlights, organize completion toast
  - source-trace UX and jump-to-source highlight flow
  - structured item editing: priority, tags, due date, status, history
  - editor/capture upgrades: images, attach button, underline, checklist projection, focus/preview/search
  - workspace and folder management UI

## Current Product Rules

- `messy` is a state an item can be in; messy items can exist anywhere, including inside folders.
- `Inbox` is the current smart view/filter over unassigned items.
- Folder navigation uses `Projects`, `Dev`, and `Media` sections backed by folder section metadata.
- Folder views can contain both notes and organized items.
- The right pane uses the current unified editor/detail surface for all items.
- A todo should look like the shared row plus a checkbox, not a separate legacy component.
- Source-note navigation should jump to the note in a visible note context and highlight the related snippet.
- Ignore old PARA-specific assumptions. Folders/workspaces are the current organizing model unless the user says otherwise.

## Architecture

- Core files and folders:
  - `src/App.jsx`
  - `src/components/`
  - `src/hooks/`
  - `src/lib/`
  - `src/styles/`
  - `src/store.js`
  - `src/ai.js`
- Keep logic close to the existing module boundaries unless the user explicitly asks for another refactor.
- Reuse existing helpers and UI patterns before adding new ones.
- Do not reintroduce old todo row components or duplicate list styles.

## Validation

When code changes are made, run:

- `npm run lint`
- `npm run build`
