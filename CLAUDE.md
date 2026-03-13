# Canvas Notes App

A distraction-free notes app inspired by Apple Notes and iA Writer. Built with React 19 + Vite + Zustand + Lucide icons.

## Planning Docs

**Read `planning/plan.md` before making architectural decisions.** It contains all product decisions for Canvas V2 — the "Mess → Organize" AI notes app. Key docs:
- `planning/plan.md` — master plan (all decided UX, data model, build order)
- `planning/plan_tech_stack.md` — tech stack decisions
- `planning/plan_Q&A_round*.md` — Q&A history (context for why decisions were made)

## Project Structure

```
/messy-notes          ← Active version (always work here)
  src/
    App.jsx           ← All UI components (NoteContextMenu, SearchOverlay, App)
    store.js          ← Zustand store (state, persistence, actions)
    index.css         ← All styles + design tokens (CSS custom properties)
    main.jsx          ← Entry point
```

## Tech Stack

- **CSS custom properties** for theming (light/dark)
- No TypeScript. No Tailwind. Plain CSS with design tokens.

## Design Tokens (MUST USE — never hardcode values)

All tokens are defined in `index.css` under `:root` and `[data-theme="dark"]`.

### Colors
| Token | Purpose |
|---|---|
| `--bg-primary` | Main background |
| `--bg-secondary` | Elevated surfaces (code blocks, inputs) |
| `--bg-tertiary` | Tertiary surfaces |
| `--bg-hover` | Hover state backgrounds |
| `--bg-active` | Active/pressed state backgrounds |
| `--bg-sidebar` | Sidebar background |
| `--text-primary` | Primary text |
| `--text-secondary` | Secondary/muted text |
| `--text-tertiary` | Tertiary/hint text |
| `--border` | Subtle borders |
| `--border-strong` | Prominent borders |
| `--accent` | Brand accent (orange) |
| `--accent-soft` | Accent background tint |
| `--shadow` | Subtle shadow |
| `--shadow-lg` | Prominent shadow (modals, dropdowns) |
| `--selection` | Text selection color |

### Typography
| Token | Usage |
|---|---|
| `--font-sans` | Inter — UI text, headings, labels |
| `--font-mono` | IBM Plex Mono — editor body, code |

### Common Sizes (from existing code)
- Sidebar width: `240px`
- Note list width: `280px`
- Editor max-width: `680px` (640px in focus mode)
- Border radius: `6px` (elements), `8px` (cards/menus), `12px` (modals)
- Icon sizes: `10px` (inline), `14px` (menu items), `16px` (buttons/nav), `32px`/`48px` (empty states)

## Component Reuse Rules (CRITICAL)

### Before creating ANY new component or style:
1. **Search the codebase first.** Check `App.jsx` for existing components and `index.css` for existing CSS classes.
2. **Reuse what exists.** Extend existing components with props — do NOT create variants.
3. **Never duplicate these existing components** — use them directly:
   - `NoteContextMenu` — right-click context menu pattern
   - `SearchOverlay` — modal overlay pattern (backdrop + centered content)
   - `.icon-btn` — all icon-only buttons
   - `.folder-item` — sidebar list items
   - `.note-item` — note list items
   - `.context-menu` + `.context-menu-item` — dropdown/context menu pattern
   - `.empty-state` — empty state pattern
   - `.toggle-view-btn` — small toggle/pill button
4. **Never hardcode colors, spacing, or font values.** Always use CSS custom properties from the token list above.
5. **If adding a new token**, add it to both `:root` AND `[data-theme="dark"]` in `index.css`.

### Style Patterns (follow these exactly)
- Transitions: `0.1s ease` for interactive elements, `0.15s ease` for overlays, `0.2s ease` for layout
- Hover states use `var(--bg-hover)` background
- Active/selected states use `var(--accent-soft)` background with `var(--accent)` text
- Danger actions use `#FF453A` (this is the only hardcoded color allowed)
- Font sizes: `11px` (meta/counts), `12px` (previews), `13px` (sidebar/menu items), `14px` (list titles), `15px` (body/search), `28px` (editor title)
- All animations use `fadeIn` or `slideDown` keyframes already defined

### When modifying UI:
- Keep all components in `App.jsx` (single file architecture)
- Keep all styles in `index.css` (single stylesheet)
- Keep all state in `store.js` (single store)
- Do NOT create new files for components, styles, or utilities unless explicitly asked

## Keyboard Shortcuts (existing)
- `Cmd+N` — New note
- `Cmd+Shift+F` — Search
- `Cmd+/` — Toggle sidebar
- `Cmd+D` — Focus mode
- `Cmd+Shift+L` — Toggle theme
- `Cmd+P` — Toggle preview
