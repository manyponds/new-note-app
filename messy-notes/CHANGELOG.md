# Changelog

## v0.6.2 — Sortie Workspace Restore (2026-03-11)

### Sections And Seeded Workspace
- Replaced the temporary PARA grouping with the restored Sortie workspace sections: `Projects`, `Dev`, and `Media`
- Added a one-time workspace restore that seeds the missing Sortie folders and their tabs when the app loads from an empty bootstrap state
- `Inbox` is now the label for the unassigned top view so restored inbox tabs read correctly
- Organized list view groups restored folders under the same sidebar sections

## v0.6.1 — Folder Sections Restored (2026-03-11)

### Sidebar And Organized Views
- Restored lightweight folder sections in the UI: `Projects`, `Areas`, `Resources`, and `Archive`
- Root folders now persist a `paraType` field so section placement survives reloads and migrations
- Adding a folder now happens inside a specific section, and folder moves keep section metadata in sync
- Organized list view in `All -> Organized` is grouped by the same section labels again
- Renamed the archive disclosure row to `Archived Items` to avoid colliding with the folder `Archive` section

## v0.6.0 — Reordering, Source Trace, Structured Editing (2026-03-11)

### Lists And Dragging
- Added list sorting across views, including `manual` ordering backed by store order
- Added drag reordering for workspaces, folders, and items
- Dropping onto an item now nests it as a sub-item; dropping onto a folder nests it as a sub-folder
- Folder views now respect the organized / messy / both lens while still treating `messy` as a state an item can carry anywhere

### AI Organize
- AI organize can now update existing items instead of only creating new ones
- Source links now store source snippets and source block ranges for traceability
- Organize runs show completion toasts with `Undo`
- User-edited items no longer get silently overwritten; suggested AI updates are surfaced as applyable toasts

### Editor And Source Trace
- Added structured item controls for priority, status, due date, and tags
- Added recent change history in the detail pane
- Added linked source cards with jump-to-source and highlight behavior
- Added note coverage highlighting so source notes show which blocks have already been extracted
- Added preview toggle, checklist projection, image paste/drop/upload, image lightbox, and underline formatting

### Workspace And Folder Management
- Added workspace management UI for add / rename / delete
- Added folder context actions for rename, sub-folder creation, icon picking, and delete
- Added keyboard search overlay (`Cmd+Shift+F`) plus focus (`Cmd+D`) and preview (`Cmd+P`) toggles

## v0.5.2 — Claude Workflow Automation (2026-03-11)

### Workflow
- Added repo-local Claude instructions in `CLAUDE.md` and `.claude/agent.md`
- New rule: after each completed change, update `CHANGELOG.md`, bump `package.json` to the matching version, and create a scoped git commit
- Commits must include only task-related files and must not sweep in unrelated dirty work

---

## v0.5.1 — Drag-to-Nest + Shift+Enter Sub-Items (2026-03-10)

### List View Interactions
- **Drag-to-nest** — drag an item onto another item in any list view to make it a sub-item. Visual dashed outline shows the drop target. Prevents circular nesting (can't nest into self or descendants)
- **Shift+Enter** — creates a new sub-item under the currently active item. Auto-expands the parent to show the new child
- **`moveItemToParent(id, parentId)`** — new store action for programmatic re-parenting. Inherits parent's folder and cascades to children

---

## v0.5.0 — Messy Flag + Sub-Items (2026-03-10)

### Data Model
- **`messy` boolean flag** on all items — "messy" is now an explicit property, not a derived heuristic
  - All new user-created items start as `messy: true`
  - AI-created items default to `messy: false`
  - Toggleable in the detail view header
- **"Messy Notes" is now a smart filter** — shows all items with `messy === true`, regardless of folder. Messy items can live in folders and still appear in the Messy Notes view
- **Sub-items are full items** — `parentItemId` links children to parents, unlimited nesting depth
  - Sub-items inherit parent's folder on move
  - `createSubItem(parentId)` action in store
- **v4 → v5 migration** — adds `messy` flag to all existing items (heuristic: `createdBy === 'user' && !folderId`)

### Detail View (Editor)
- **Breadcrumbs** — when viewing a sub-item, shows clickable parent chain for navigation
- **Messy toggle** — pill badge in header to mark/unmark item as messy
- **AI origin badge** — shows "AI created" badge for AI-generated items
- **Sub-items section** — below the editor body, lists all children with checkboxes (todos) or file icons (notes), clickable to navigate

### List Views
- **Collapsible sub-items** in Messy Notes and Folder views — parent items with children show expand/collapse toggle
- **Origin indicators** in folder views — sparkle icon for AI-created items, pen icon for messy items

### AI
- AI now filters messy items by `item.messy` flag instead of `createdBy === 'user' && !folderId`
- AI-created items explicitly set `messy: false`

---

## v0.4.0 — Unified Data Model (2026-03-10)

### Data Model
- **Unified `items[]` array** — merged separate `notes[]` and `organizedItems[]` into a single array
- **Item type field** — `type: 'note' | 'todo'` with toggleable type via `toggleItemType`
- **Global QuickAdd type** — `quickAddType` persisted state, shared across all QuickAdd inputs
- **v3 → v4 migration** — converts old notes + organized items into unified items, subtasks into child items

### UI
- **Type toggle icons** — checkmark (todo) / file icon (note) in list views and detail view
- **QuickAdd type toggle** — click the icon to switch between creating notes and todos
- **Unified Editor** — same editor component for all items regardless of type
- All views updated to use unified `items` store

### Removed
- Separate `notes[]` and `organizedItems[]` arrays
- `activeNoteId` (replaced by `activeItemId`)
- Subtask-specific actions (replaced by sub-items)
- `ItemDetailPane` component (Editor handles everything)

---

## v0.3.0 — Nested Folders, Sub-Tasks & Due Dates

### Data Model
- **Nested folders** — `parentId` field on folders enables unlimited folder nesting
- **Folder icons** — `icon` field on folders (user-selectable)
- **Sub-tasks** — `parentItemId` on organized items for parent/child relationships
- **Due dates** — `dueDate` field on organized items
- **Sidebar counts setting** — `showSidebarCounts` toggle
- **v2 → v3 migration** — adds `parentId`, `icon` to folders; `parentItemId`, `dueDate` to items

### UI
- Collapsible nested folder tree in sidebar
- Folder icon picker
- Due date badges on list items (with overdue styling)
- Sidebar counts toggle in Settings
- Folder tree building helper (`buildFolderTree`)

---

## v0.2.0 — AI Organizing Layer & Archive

### Data Model
- **Organized items** — `organizedItems[]` array with AI-extracted todos
  - Fields: `type`, `status`, `priority`, `tags`, `subtasks`, `createdBy`, `linkedNoteIds`
  - `userEdited` flag — AI won't overwrite user-edited items
- **AI folders** — `aiFolders[]` array for AI-created categories
- **Archive** — `archived`, `archivedAt` fields on notes; `folderId` for manual filing
- **View state** — `activeView`, `activeItemId`, `noteJumpHighlight`
- **v1 → v2 migration** — adds archive fields to notes, structured fields to organized items

### UI
- Sidebar navigation: Messy Notes, All, All Todos, Today's Focus, Unorganized
- Organized list view (items grouped by folder)
- View toggle: Organized / Messy / Both
- "Show original" — jump from organized item to source note with highlight
- Archive section in sidebar
- Command palette (Cmd+K) with search across notes, folders, commands
- Toast notifications for organize results

### AI
- Background AI processing via Claude API (debounced 5s after typing)
- Automatic folder creation from note content
- Todo extraction with priority detection ("urgent", "p1" → high)
- Tag extraction from content
- Duplicate detection (won't re-extract same item)
- Source linking (`linkedNoteIds` tracks origin)
- "Organizing..." progress indicator
- API key stored in Settings (user-provided)

---

## v0.1.0 — Foundation: Notes Editor

### Core
- **React 19 + Vite + Zustand** with localStorage persistence
- **Single-file architecture** — App.jsx (components), store.js (state), index.css (styles)
- **Tiptap rich text editor** — headings, lists, blockquotes, code blocks, task lists, highlights, links, typography
- **Slash commands** — type `/` for block-level formatting (Notion-style)
- **Floating toolbar** — appears on text selection (bold, italic, strikethrough, code, highlight, headings, lists, quotes)

### UI
- Three-pane layout: sidebar + list pane + detail pane
- Workspace pills (All, Personal, Work, Side Project)
- Search input in list pane
- Keyboard shortcuts: Cmd+N (new), Cmd+/ (sidebar), Cmd+Shift+L (theme), Cmd+D (focus), Cmd+P (preview)
- Light/dark theme with system detection
- CSS custom properties design token system
- First-run experience (creates initial empty note)
