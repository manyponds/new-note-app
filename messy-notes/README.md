# Messy Notes

Prototype for the Canvas "Mess -> Organize" notes app.

## Read First

If you are working on this folder, start here instead of loading the old planning stack:

1. `messy-notes/AGENTS.md`
2. `messy-notes/CONTEXT.md`
3. `messy-notes/CHANGELOG.md`

These are living docs and should be updated when `messy-notes` behavior or structure changes materially.

Older planning docs under `ignore-planning/` are archival and may be stale. Do not treat them as the current spec unless the user explicitly says to.

## Current Scope

- Focus is on UI/UX and backend/state correctness.
- `messy` is a state an item can be in, so messy items can exist anywhere.
- Folder navigation is grouped into `Projects`, `Dev`, and `Media` sections.
- Empty bootstrap state restores the Sortie folders and current tab titles from the saved support snapshot.
- Current active work is centered on list ordering/reordering, source-trace UX, structured item editing, editor/capture upgrades, workspace/folder management UI, and the current AI gaps called out in `CONTEXT.md`.
- The app currently uses a three-pane layout:
  - sidebar
  - list pane
  - detail pane

## Main Files

- `src/App.jsx` - app shell, routing, shortcuts
- `src/components/` - sidebar, panes, shared UI, settings, command palette
- `src/hooks/` - app bootstrap hooks
- `src/lib/` - shared helpers
- `src/styles/` - split CSS by area
- `src/store.js` - Zustand state and persistence
- `src/index.css` - CSS import entrypoint
- `src/ai.js` - AI integration layer

## Commands

- `npm install`
- `npm run dev`
- `npm run lint`
- `npm run build`
