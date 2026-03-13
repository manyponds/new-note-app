# Messy Notes Context

This folder is a focused prototype for the Canvas "Mess -> Organize" notes app.

This file is intended to be a living summary. If `messy-notes` changes materially, update this file together with `messy-notes/AGENTS.md` and `messy-notes/README.md`.

## What Matters Right Now

- Work is currently focused on UI/UX and state correctness.
- Older planning docs are archival only and should not be treated as the current product spec by default.
- The goal is to keep the app aligned with the current codebase, changelog, and latest user direction.

## Current UX Rules

- The app is a three-pane layout:
  - sidebar
  - list pane
  - detail pane
- Sidebar primary views are:
  - `Inbox`
  - `All`
  - `Unorganized`
  - `Today's Focus`
- Folder navigation is grouped into `Projects`, `Dev`, and `Media` sections.
- `messy` is just a state an item can be in. A messy item can exist with or without a folder.
- `Inbox` is the smart view over unassigned / still-unsorted items.
- Folder views can contain both notes and organized items.
- The right pane uses the current unified editor/detail surface for all items.
- A todo is the same shared list row with a checkbox.
- Clicking back to a source note should jump to a visible note context and highlight the relevant snippet.
- Ignore old PARA-specific assumptions unless the user explicitly brings them back.

## Current Data Model

- `items`
  - unified item collection for notes and todos
  - `messy` is an explicit boolean state
  - `parentItemId` handles nesting/sub-items
  - `folderId` and `workspace` handle placement
- `aiFolders`
  - generic folder collection with nesting, workspace association, and section metadata
- `workspaces`
  - top-level workspace pills / scopes

## Current Backlog

- sort and manual ordering in list views
- drag/reorder for workspaces, items, and folders
- drag-on-top to nest into an item/folder, drag-between to reorder
- AI upgrades only for current gaps: update existing items, source ranges, coverage/highlights, organize completion toast
- source-trace UX and jump-to-source highlight flow
- structured item editing: priority, tags, due date, status, history/evolution
- editor/capture upgrades: images, attach button, underline, checklist projection, focus/preview/search
- workspace and folder management UI

## Important File Map

- `src/App.jsx`
  - app shell, routing, layout, shortcuts
- `src/components/`
  - sidebar, editor, list views, item detail, settings, command palette, shared UI
- `src/hooks/`
  - app bootstrap hooks like theme + first-run setup
- `src/lib/`
  - view/data helper utilities
- `src/styles/`
  - split CSS by area instead of one monolithic stylesheet
- `src/store.js`
  - Zustand state, persistence, view/navigation state
- `src/index.css`
  - CSS import entrypoint
- `src/ai.js`
  - AI scheduling/integration layer

## Current Known Good State

- Folder contents support both notes and organized items.
- Empty bootstrap state restores the Sortie folders and current tab titles from the saved support snapshot.
- Shared list-row UI is in place for the current major views.
- The app uses a unified `items[]` model with nested sub-items.
- `App.jsx` and styling are split into smaller modules.
- Lint and build pass.

## Deferred / Not The Focus

- broad product rewrites based on archived planning docs
- new PARA-specific work unless the user explicitly requests it
- further UI decomposition if `list-views.jsx` or `editor-pane.jsx` grows too large again
