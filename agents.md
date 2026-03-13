# Canvas Notes App — Agent Instructions

> This file provides instructions for AI coding agents (GPT, Cursor, Copilot, etc.) working on this project.
> For Claude Code, see `CLAUDE.md` in the same directory.

## Planning Docs

**Read `planning/plan.md` before making architectural decisions.** It contains all product decisions for Canvas V2 — the "Mess → Organize" AI notes app. Key docs:
- `planning/plan.md` — master plan (all decided UX, data model, build order)
- `planning/plan_tech_stack.md` — tech stack decisions
- `planning/plan_Q&A_round*.md` — Q&A history (context for why decisions were made)

## Project Overview

Canvas is a distraction-free notes app inspired by Apple Notes and iA Writer. Built with React 19 + Vite + Zustand + Lucide icons. Plain CSS with design tokens — no Tailwind, no TypeScript.

## Active Working Directory

Always work in `/messy-notes` — this is the current active version.

```
messy-notes
  App.jsx       ← All UI components live here (single file)
  store.js      ← Zustand state management (persisted to localStorage)
  index.css     ← All styles + design tokens
  main.jsx      ← Entry point
```

## Tech Stack

- React 19 (JSX, not TSX)
- Vite 7
- Zustand 5 (state management)
- Lucide React (icons)
- CSS custom properties for theming
- No TypeScript. No Tailwind. No styled-components. Plain CSS.

---

## CRITICAL: Component & Style Reuse Rules

### The #1 Rule: Search Before You Create

Before writing ANY new component, CSS class, or utility function:
1. Read `App.jsx` and check if a similar component already exists
2. Read `index.css` and check if a similar CSS class already exists
3. If something similar exists, REUSE IT — extend with props, not duplication

### Existing Components (NEVER recreate these)

| Component | What It Does | Where |
|---|---|---|
| `NoteContextMenu` | Right-click dropdown menu | App.jsx |
| `SearchOverlay` | Modal overlay with search input | App.jsx |
| `App` | Main layout (sidebar + note list + editor) | App.jsx |

### Existing CSS Patterns (REUSE these, don't make variants)

| Class | Pattern | Use For |
|---|---|---|
| `.icon-btn` | 32x32 icon button, transparent bg, hover state | Any icon-only button |
| `.folder-item` | Sidebar list row with icon + text + count | Any sidebar list item |
| `.note-item` | Note list card with title + preview + date | Any list item card |
| `.context-menu` + `.context-menu-item` | Floating dropdown menu | Any dropdown/popover menu |
| `.search-overlay` + `.search-modal` | Backdrop + centered modal | Any modal/dialog |
| `.empty-state` | Centered icon + text + hint | Any empty/placeholder state |
| `.toggle-view-btn` | Small pill toggle button | Any small toggle |
| `.new-folder-input` | Inline text input | Any inline form input |

### Existing Utility Functions (don't rewrite)

| Function | Purpose |
|---|---|
| `renderMarkdown(text)` | Simple markdown → HTML |
| `formatDate(iso)` | Relative date formatting ("Just now", "3h ago", etc.) |
| `getPreview(content)` | Extract plain text preview from markdown |
| `wordCount(text)` | Count words in text |

---

## Design Tokens — ALWAYS USE THESE

Never hardcode colors, fonts, spacing, or shadows. Use CSS custom properties from `index.css`.

### Colors
```css
--bg-primary        /* Main background */
--bg-secondary      /* Elevated surfaces */
--bg-tertiary       /* Tertiary surfaces */
--bg-hover          /* Hover backgrounds */
--bg-active         /* Active/pressed backgrounds */
--bg-sidebar        /* Sidebar background */
--text-primary      /* Primary text */
--text-secondary    /* Muted text */
--text-tertiary     /* Hint/placeholder text */
--border            /* Subtle borders */
--border-strong     /* Prominent borders */
--accent            /* Orange brand color */
--accent-soft       /* Orange tint background */
--shadow            /* Subtle box-shadow */
--shadow-lg         /* Modal/dropdown box-shadow */
--selection         /* Text selection */
```

### Typography
```css
--font-sans         /* Inter — UI text, headings, labels */
--font-mono         /* IBM Plex Mono — editor body, code blocks */
```

### Font Sizes (established scale)
- `11px` — metadata, counts, word count
- `12px` — previews, hints
- `13px` — sidebar items, menu items, inputs
- `14px` — note list titles
- `15px` — body text, search input, markdown preview
- `28px` — editor title

### Border Radius (established scale)
- `4px` — small elements (toggle buttons, inline code)
- `6px` — standard elements (buttons, list items, inputs)
- `8px` — cards, code blocks, context menus
- `12px` — modals

### Transitions (established patterns)
- `0.1s ease` — interactive elements (hover, click)
- `0.15s ease` — overlays (fade in/out)
- `0.2s ease` — layout changes (sidebar collapse, panel resize)

### Style Rules
- Hover states: use `var(--bg-hover)` background
- Selected/active states: use `var(--accent-soft)` bg + `var(--accent)` text
- Danger actions: `#FF453A` (only allowed hardcoded color)
- If adding a NEW token, add to both `:root` AND `[data-theme="dark"]`

---

## Architecture Rules

1. **Single-file components** — All components stay in `App.jsx`. Don't split into separate files unless explicitly asked.
2. **Single stylesheet** — All styles in `index.css`. No CSS modules, no inline styles (except dynamic positioning like context menus).
3. **Single store** — All state in `store.js` via Zustand. No React context, no prop drilling.
4. **Icons from Lucide only** — Import from `lucide-react`. No custom SVGs, no other icon libraries.

## State Management

The Zustand store in `store.js` handles:
- Notes CRUD (create, update, delete, pin, move)
- Folders CRUD (create, delete)
- UI state (sidebar, focus mode, theme, search)
- Persistence to `localStorage` under key `canvas-notes-state`

When adding new state: add it to the store, not to component-level state (unless it's purely UI-local like form inputs).

## Keyboard Shortcuts (existing)

| Shortcut | Action |
|---|---|
| `Cmd+N` | New note |
| `Cmd+Shift+F` | Search |
| `Cmd+/` | Toggle sidebar |
| `Cmd+D` | Focus mode |
| `Cmd+Shift+L` | Toggle theme |
| `Cmd+P` | Toggle preview |

---

## Pre-Implementation Checklist

Before writing code, verify:
- [ ] Have I read `App.jsx` to check for existing components?
- [ ] Have I read `index.css` to check for existing styles?
- [ ] Am I using design tokens instead of hardcoded values?
- [ ] Am I extending an existing component rather than creating a duplicate?
- [ ] Am I following the established font size / border radius / transition scales?
- [ ] Does my new CSS class need to work in both light and dark themes?
