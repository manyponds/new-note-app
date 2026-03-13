# Canvas V2 - "Mess -> Organize"

> Synthesized from all planning Q&A docs through 2026-03-10, including files under `planning/ignore/`.
> When older and newer Q&A conflict, the newer decision wins unless this document explicitly preserves the older one.

## Product Summary

Canvas is a local-first, desktop-first notes app where messy brain dumps and structured project management live in one system.

The AI is not a separate "AI mode." It should feel like a quiet collaborator inside the workspace:
- you dump thoughts with zero ceremony
- AI organizes in the background
- your original notes stay intact
- organized items stay editable and traceable
- the product never turns into a guilt machine

## Core Experience

1. Open the app and start typing immediately.
2. Capture messy notes or todos with no onboarding and no required structure.
3. AI processes in the background after a short pause.
4. Organized items appear in the right folders and can link back to exact source ranges.
5. You can keep working either from messy captures or from the organized/project-management side.
6. AI can update or link existing items, not just create net-new ones.
7. User edits always take priority over silent AI changes.

## Design Principles

- Original capture is never lost.
- The app should feel like a shared workspace with AI, not an "AI-branded" product.
- Same element, same behavior everywhere: items should remain fully interactable regardless of where they appear.
- Build modularly so IA and views can be changed without rewriting the core model.
- Desktop-first now; mobile and instant capture later.
- No guilt loops. The app should help the user re-engage, not punish them.

## Mental Model

### Unified Item System

- Everything is an `Item`.
- Each item has a `type`: `note` or `todo`.
- Each item also has a `mode`: `messy` or `organized`.
- Notes and todos share the same core capabilities unless explicitly stated otherwise.
- Todos can be completed; notes cannot. Otherwise the model should stay shared and future-proof.

### Messy vs Organized

- "Messy" is its own state, not just "no folder."
- A messy item can live unassigned or inside a folder.
- `Messy Notes` is a smart filter for all messy items, including messy items that were moved into a folder.
- Organized items must belong to a folder.
- Moving something into a folder does not automatically make it non-messy.
- Users can create organized notes or todos directly inside folders.
- Organized items cannot be moved back to a null-folder state; they can move between folders.

### Relationships

- One messy note can spawn multiple organized items across multiple folders.
- AI-created or user-created organized items can later gain links back to messy notes.
- AI must check the existing system before creating new items.
- A single item belongs to one folder at a time.
- Source links should be explicit and traceable via note id plus source range.

### Sub-items

- Sub-items are just items with `parentItemId`.
- Unlimited nesting.
- Sub-items can be notes or todos.
- Sub-items inherit their parent's folder.
- Clicking a sub-item opens the same detail view, with breadcrumbs.
- AI can create sub-items under organized items.
- AI should not create sub-items directly under messy items.

## High-Level Data Model

```js
Workspace {
  id,
  name,
  order
}

Folder {
  id,
  name,
  icon,
  workspaceId,
  paraType,        // project | area | resource | archive
  createdBy,       // user | ai
  order,
  linkedAreaId,    // optional: lets a project render under an area
  relatedFolderIds,
  archivedAt
}

Item {
  id,
  title,
  body,
  type,            // note | todo
  mode,            // messy | organized
  workspaceId,
  folderId,        // required for organized items
  parentItemId,
  createdBy,       // user | ai
  userEdited,
  status,
  priority,
  dueDate,
  tags[],
  sourceLinks[],
  history[],
  createdAt,
  updatedAt,
  archivedAt
}

SourceLink {
  sourceItemId,
  sourceRange,
  lastSyncedAt
}
```

Implementation note:
- keep the model unified
- do not maintain separate long-term concepts for "notes array" vs "organized items array"
- treat note/todo and messy/organized as shared item attributes, not separate systems

## Information Architecture

### App Shell

- Three-pane layout at all times: sidebar, list pane, detail pane.
- Workspace pills live at the top of the app: `[All] [Personal] [Work] [Side Project]`.
- Detail pane stays visible; it is not a modal or temporary inspector.

### Sidebar

Top smart filters:
- `Messy Notes`
- `All` (all notes + todos)
- `Unorganized`
- `Today's Focus` as a planned view

Below that:
- `Projects`
- `Areas`
- `Resources`
- `Archive`

Sidebar rules:
- PARA stays.
- Section headers are subtle.
- Sections are reorderable.
- Sections can collapse on hover without heavy nesting treatment.
- Archive is collapsed by default.
- Counts are on by default but toggleable in settings.
- AI-created folders get only a very subtle indicator.
- Folder icons are user-selectable.

### PARA Structure

- PARA is a graph, not a strict tree.
- Projects can belong to an Area or stand alone.
- Areas can exist with or without Projects.
- Resources can relate to Projects or Areas, or stand alone.
- Archives apply to anything.
- In the sidebar, projects may render under an Area when linked, but this is metadata-driven, not a deep arbitrary folder tree.

### Important View Distinction

- `All` in the sidebar is not the same thing as `Messy` mode.
- `Messy Notes` is a smart filter over messy items.
- `All` is a broad context containing any notes/todos.
- `Organized / Messy / Both` is a view lens that lives in the list pane header.

## List Pane

### List Pane View Toggle

At the top of the list pane:
- `[Organized]`
- `[Messy]`
- `[Both]`

Behavior:
- The toggle controls list-pane content, not sidebar selection.
- `Organized` shows organized items for the current context.
- `Messy` shows messy notes/items for the current context.
- `Both` shows notes as parents with organized items nested under them.
- Sidebar remains the broad navigation context while the toggle changes the current lens.

The implementation should stay modular because IA may still be refined in prototype.

### Folder Toolbar

Folder views get a small toolbar at the top of the list pane:
- `[+ Add]`
- `[Filter]`
- `[Sort]`
- `[View]`

Support:
- filter by tag, priority, status, source note, date range
- sort by priority, date, manual, alphabetical
- view picker supports list, grouped, and grid
- Resource folders can default to more visual/image-heavy views

### Quick Add and List Editing

- Persistent quick-add input at the top of every relevant list.
- Last-picked add type should persist globally across list contexts.
- `Shift+Enter` creates a new sibling item below the current one in list contexts.
- Dragging one item into another creates a sub-item.
- Multi-select and bulk actions belong in folder/project-management views.

### All Todos View

`All Todos` should exist as a first-class smart view with toggleable presentations:
- flat
- grouped by source
- grouped by priority/status

## Detail Pane

- Notes open in the editor.
- Organized items open in the same detail pane model.
- Source metadata should be subtle by default.
- Notes show an `organized from this note` section below the body.
- That section uses the same fully interactive item UI as everywhere else.
- Organized items can show a subtle source note link and source context.
- Clicking a source link navigates to the note and highlights the relevant range.
- Sub-items open in the detail pane with breadcrumbs.

## Editor and Capture Flow

- First session: empty note and a cursor. No onboarding.
- Editor: Tiptap with markdown-friendly writing.
- Style: minimal by default, floating toolbar on selection.
- Body uses a mono font.
- Show a subtle `organizing...` indicator while AI is processing.

Images:
- paste from clipboard
- drag and drop
- insert from toolbar
- inline, left-aligned, resizable with handles
- click to open in a lightbox
- Resource folders can switch to grid view for image-heavy collections

Checklist behavior:
- checklist items inside a note should also appear in the sub-item section below the note
- those gathered items need a jump-back affordance to the original location in the note

## Visual Direction

- Stripped-down and calmer than the current build.
- Less chrome, more whitespace.
- Mix of Apple Notes calmness, Things-like clarity, and Notion/TickTick item flexibility.
- Round checkboxes.
- List rows should stay minimal and title-first.
- Do not show inline tag pills in list rows.
- Do not show heavy source metadata in organized list rows.
- Show only the most useful signals inline: type/checkbox, title, maybe date or priority.
- Source links and AI markers should stay subtle.

## AI Behavior

- AI runs automatically in the background, debounced after typing stops.
- Use automatic organization with undo toast, not a review queue.
- Intelligence target: Level 3.
  - connect dots across notes
  - understand goals and project context
  - do more than simple filing

### Organization Rules

- Folder granularity should stay medium/project-level.
- Tags handle sub-topics and richer context.
- AI can set or update tags, priority, dates, and status.
- AI parsing should be context-aware:
  - line breaks help but are not required
  - paragraphs can contain multiple thoughts
  - lists often imply multiple items
  - users can split/merge if AI gets it wrong

### What AI Creates

- Default automatic AI output from messy items is organized todos and sub-todos.
- AI may create organized notes only when the user explicitly invokes an organize action for that outcome.
- AI can decide a new thought fits as a sub-item under an existing organized item instead of creating a new top-level item.

### Linking to Existing Items

This is a core behavior:
- AI must not only create net-new items.
- It should search for existing organized items that match new messy input.
- It can add notes, subtasks, tags, priority changes, or other updates to an existing item when that is the better match.
- Directly created organized items should be eligible for later messy-note linking.

### Messy Note Placement

- Multi-topic messy notes stay as messy captures and spawn organized items across folders.
- Clearly single-topic messy notes can be moved by the user or by AI into a relevant folder.
- If moved, the note stays messy and should still appear in the `Messy Notes` smart filter.

## Sync, Trust, and Editing Rules

- Original messy captures remain intact as the source record.
- Every organized item should keep source note plus source range metadata.
- `userEdited` means "handle carefully," not "AI can never help again."

When a source note changes:
- untouched organized items may auto-update
- user-edited organized items should get a suggestion, never a silent overwrite

Contradictions should show evolution instead of silently replacing history.
Example:
- `$2000 -> $2500 (June 15)`

Trust-building UI:
- `Unorganized` view for AI leftovers
- subtle highlight/indicator in notes for organized ranges
- note/item linkage shown mainly in detail view, not noisy list badges

History:
- keep lightweight history/logging for meaningful changes and stale-item context
- do not require the user to manage a manual log

## Interaction Rules

- Same item UI everywhere.
- Direct creation inside folders is first-class.
- Drag messy items onto folders to file them.
- Drag items between folders to refile them.
- Drag items into items to nest them.
- Organized notes must have a folder.
- Sub-items must stay in the same folder as their parent.
- Items cannot live in multiple folders.
- Archiving a project should cascade associated messy notes/items into archive rather than leaving them active.

Manual filing support in V1:
- move-to-folder quick picker
- slash-style move command if command UI exists

## AI Personality and Tone

- Lowercase, warm, personable, lightly kawaii-adjacent.
- Not corporate.
- Not overly intimate.
- Not anthropomorphic.
- Not parasocial.
- Best tone mix:
  - minimal and warm for toasts
  - more conversational and encouraging for deeper check-ins
- Avoid hearts and over-affectionate language.

## Anti-Guilt Product Strategy

Long-term loop:
1. Dump
2. Organize
3. Focus
4. Engage
5. Celebrate
6. Reflect
7. Re-evaluate gracefully

Rules:
- The app should expect low completion rates without shaming the user.
- AI should help chunk, prioritize, and reframe.
- Old items should not simply dim into irrelevance.
- Stale work should be surfaced with context, grouping, and gentle reflection instead of passive decay.
- Group stale tasks by pattern/category instead of nagging one item at a time.
- AI should be invisible while the user is actively writing.
- Do not force an AI greeting screen every time the app opens.

## V1 Build Now

- Three-pane shell with workspace pills
- Unified item model
- Messy Notes, All, and Unorganized core views
- PARA folders with workspace association
- Tiptap editor with markdown flow, floating toolbar, and images
- Quick add, direct item creation in folders, and drag/drop nesting
- All Todos view
- Background AI processing with undo toast
- AI folder creation, item extraction, and source linking
- AI linking/updating of existing organized items from new messy notes
- Bidirectional editing with careful suggestion flow for user-edited items
- Tags, priorities, due dates, status
- Folder toolbar with filter, sort, and view picker
- Organized/Messy/Both list toggle
- View source note navigation plus highlight
- API key settings, theme, local persistence, and offline-safe note editing
- Keyboard/manual filing support

## V2 and Later

- AI-driven `Today's Focus`
- Natural language filtering in list panes
- Richer personality/accountability layer beyond simple toasts
- Weekly summaries
- Grouped stale-item coaching and questionnaires
- Chat window for task actions and natural-language project management
- Telegram or notification flows that deep-link into the app/chat
- Quick capture similar to Raycast
- Mobile app
- Saved/custom filtered views
- Third-party integrations
- Stronger reward/accomplishment systems

## Tech Stack

- React 19 + Vite
- Zustand + localStorage persistence
- Tiptap
- Anthropic API with user-supplied key in Settings
- Plain CSS with design tokens
- Frontend-only for V1
- Local-first, desktop-first
- Notes must work offline; AI work can queue until connectivity returns

## Still Intentionally Flexible in Prototype

- Exact density defaults in the sidebar/list
- Exact visual treatment of source-range highlights
- Exact stale-item history UI
- How much of the accountability layer ships before V2
- Experimental display toggles in Settings for IA validation

## Open Product Notes

- App name is still TBD.
- Keep architecture extremely modular because IA and presentation will keep evolving in prototype.
