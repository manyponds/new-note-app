import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Highlight from '@tiptap/extension-highlight'
import Link from '@tiptap/extension-link'
import Typography from '@tiptap/extension-typography'
import { formatDistanceToNow } from 'date-fns'
import {
  Bold,
  CheckSquare,
  ChevronRight,
  Code,
  FileText,
  FolderOpen,
  Heading1,
  Heading2,
  Highlighter,
  Italic,
  List,
  ListOrdered,
  MoreHorizontal,
  PenLine,
  Plus,
  Quote,
  Sparkles,
  StickyNote,
  Strikethrough,
} from 'lucide-react'
import useStore from '../store'
import { scheduleOrganize } from '../ai'
import { getChildItems, getItemBreadcrumbs, getLinkedItems, getWorkspaceFolders } from '../lib/app-helpers'

function SlashCommandMenu({ editor }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const [filter, setFilter] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const menuRef = useRef(null)
  const slashPosRef = useRef(null)

  const commands = [
    { label: 'Heading 1', icon: Heading1, cmd: () => editor.chain().focus().toggleHeading({ level: 1 }).run() },
    { label: 'Heading 2', icon: Heading2, cmd: () => editor.chain().focus().toggleHeading({ level: 2 }).run() },
    { label: 'Bullet List', icon: List, cmd: () => editor.chain().focus().toggleBulletList().run() },
    { label: 'Numbered List', icon: ListOrdered, cmd: () => editor.chain().focus().toggleOrderedList().run() },
    { label: 'Task List', icon: CheckSquare, cmd: () => editor.chain().focus().toggleTaskList().run() },
    { label: 'Quote', icon: Quote, cmd: () => editor.chain().focus().toggleBlockquote().run() },
    { label: 'Code Block', icon: Code, cmd: () => editor.chain().focus().toggleCodeBlock().run() },
    { label: 'Divider', icon: MoreHorizontal, cmd: () => editor.chain().focus().setHorizontalRule().run() },
  ]

  const filtered = commands.filter((command) =>
    command.label.toLowerCase().includes(filter.toLowerCase())
  )

  useEffect(() => {
    if (!editor) return undefined

    const handleKeyDown = (view, event) => {
      if (!open) return false

      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setSelectedIndex((index) => (index + 1) % filtered.length)
        return true
      }
      if (event.key === 'ArrowUp') {
        event.preventDefault()
        setSelectedIndex((index) => (index - 1 + filtered.length) % filtered.length)
        return true
      }
      if (event.key === 'Enter') {
        event.preventDefault()
        if (filtered[selectedIndex]) {
          const from = slashPosRef.current
          const to = editor.state.selection.from
          editor.chain().focus().deleteRange({ from, to }).run()
          filtered[selectedIndex].cmd()
        }
        setOpen(false)
        return true
      }
      if (event.key === 'Escape') {
        event.preventDefault()
        setOpen(false)
        return true
      }

      return false
    }

    const origProps = editor.view.props.handleKeyDown
    editor.view.setProps({
      handleKeyDown: (view, event) => {
        if (handleKeyDown(view, event)) return true
        return origProps?.(view, event) || false
      },
    })

    return () => {
      if (editor.view && !editor.isDestroyed) {
        editor.view.setProps({ handleKeyDown: origProps || (() => false) })
      }
    }
  }, [editor, filtered, open, selectedIndex])

  useEffect(() => {
    if (!editor) return undefined

    const handleUpdate = () => {
      const { from } = editor.state.selection
      const textBefore = editor.state.doc.textBetween(Math.max(0, from - 20), from, '\n')
      const slashMatch = textBefore.match(/(?:^|\n|\s)\/([^\s/]*)$/)

      if (slashMatch) {
        const filterText = slashMatch[1] || ''
        slashPosRef.current = from - filterText.length - 1

        const coords = editor.view.coordsAtPos(from)
        const editorRect = editor.view.dom.closest('.editor-body')?.getBoundingClientRect()
        if (editorRect) {
          setPos({
            top: coords.bottom - editorRect.top + 4,
            left: coords.left - editorRect.left,
          })
        }
        setFilter(filterText)
        setSelectedIndex(0)
        setOpen(true)
      } else {
        setOpen(false)
      }
    }

    editor.on('update', handleUpdate)
    editor.on('selectionUpdate', handleUpdate)

    return () => {
      editor.off('update', handleUpdate)
      editor.off('selectionUpdate', handleUpdate)
    }
  }, [editor])

  if (!open || !pos || filtered.length === 0) return null

  return (
    <div
      ref={menuRef}
      className="slash-menu"
      style={{ position: 'absolute', top: pos.top, left: pos.left, zIndex: 100 }}
    >
      {filtered.map((command, index) => (
        <button
          key={command.label}
          className={`slash-menu-item${index === selectedIndex ? ' selected' : ''}`}
          onMouseDown={(e) => {
            e.preventDefault()
            const from = slashPosRef.current
            const to = editor.state.selection.from
            editor.chain().focus().deleteRange({ from, to }).run()
            command.cmd()
            setOpen(false)
          }}
          onMouseEnter={() => setSelectedIndex(index)}
        >
          <command.icon style={{ width: 16, height: 16, color: 'var(--text-tertiary)' }} />
          <span>{command.label}</span>
        </button>
      ))}
    </div>
  )
}

function FloatingToolbar({ editor }) {
  const [pos, setPos] = useState(null)

  useEffect(() => {
    if (!editor) return undefined

    const updateToolbar = () => {
      const { from, to, empty } = editor.state.selection
      if (empty) {
        setPos(null)
        return
      }

      const start = editor.view.coordsAtPos(from)
      const end = editor.view.coordsAtPos(to)

      setPos({
        top: start.top - 48,
        left: (start.left + end.left) / 2,
      })
    }

    const handleBlur = () => setPos(null)
    editor.on('selectionUpdate', updateToolbar)
    editor.on('blur', handleBlur)

    return () => {
      editor.off('selectionUpdate', updateToolbar)
      editor.off('blur', handleBlur)
    }
  }, [editor])

  if (!pos) return null

  const iconSize = { width: 14, height: 14 }
  const actions = [
    { icon: Bold, cmd: () => editor.chain().focus().toggleBold().run(), active: editor.isActive('bold') },
    { icon: Italic, cmd: () => editor.chain().focus().toggleItalic().run(), active: editor.isActive('italic') },
    { icon: Strikethrough, cmd: () => editor.chain().focus().toggleStrike().run(), active: editor.isActive('strike') },
    { icon: Code, cmd: () => editor.chain().focus().toggleCode().run(), active: editor.isActive('code') },
    { icon: Highlighter, cmd: () => editor.chain().focus().toggleHighlight().run(), active: editor.isActive('highlight') },
    'divider',
    { icon: Heading1, cmd: () => editor.chain().focus().toggleHeading({ level: 1 }).run(), active: editor.isActive('heading', { level: 1 }) },
    { icon: Heading2, cmd: () => editor.chain().focus().toggleHeading({ level: 2 }).run(), active: editor.isActive('heading', { level: 2 }) },
    'divider',
    { icon: List, cmd: () => editor.chain().focus().toggleBulletList().run(), active: editor.isActive('bulletList') },
    { icon: ListOrdered, cmd: () => editor.chain().focus().toggleOrderedList().run(), active: editor.isActive('orderedList') },
    { icon: CheckSquare, cmd: () => editor.chain().focus().toggleTaskList().run(), active: editor.isActive('taskList') },
    { icon: Quote, cmd: () => editor.chain().focus().toggleBlockquote().run(), active: editor.isActive('blockquote') },
  ]

  return (
    <div
      className="bubble-menu"
      style={{ position: 'fixed', top: pos.top, left: pos.left, transform: 'translateX(-50%)' }}
    >
      {actions.map((action, index) =>
        action === 'divider' ? (
          <div key={index} className="bubble-divider" />
        ) : (
          <button
            key={index}
            onMouseDown={(e) => {
              e.preventDefault()
              action.cmd()
            }}
            className={action.active ? 'active' : ''}
          >
            <action.icon style={iconSize} />
          </button>
        )
      )}
    </div>
  )
}

export function Editor() {
  const activeItemId = useStore((s) => s.activeItemId)
  const items = useStore((s) => s.items)
  const updateItem = useStore((s) => s.updateItem)
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)
  const toggleItemType = useStore((s) => s.toggleItemType)
  const toggleMessy = useStore((s) => s.toggleMessy)
  const createSubItem = useStore((s) => s.createSubItem)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const isOrganizing = useStore((s) => s.isOrganizing)
  const noteJumpHighlight = useStore((s) => s.noteJumpHighlight)
  const setNoteJumpHighlight = useStore((s) => s.setNoteJumpHighlight)
  const setActiveFolder = useStore((s) => s.setActiveFolder)
  const setActiveItem = useStore((s) => s.setActiveItem)

  const item = items.find((i) => i.id === activeItemId)
  const isMessy = item?.messy

  const titleRef = useRef(null)
  const skipNextUpdate = useRef(false)
  const availableFolders = item
    ? getWorkspaceFolders(aiFolders, activeWorkspace)
    : []

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({ placeholder: 'Start writing...' }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Highlight,
      Link.configure({ openOnClick: true }),
      Typography,
    ],
    content: item?.body || '',
    onUpdate: ({ editor: nextEditor }) => {
      if (skipNextUpdate.current) {
        skipNextUpdate.current = false
        return
      }
      if (activeItemId) {
        updateItem(activeItemId, { body: nextEditor.getHTML() })
        // Only trigger AI organize for messy items
        if (isMessy) scheduleOrganize()
      }
    },
    editorProps: {
      attributes: { class: 'tiptap' },
    },
  })

  useEffect(() => {
    if (editor && item) {
      const currentContent = editor.getHTML()
      if (currentContent !== (item.body || '')) {
        skipNextUpdate.current = true
        editor.commands.setContent(item.body || '', false)
      }
    }
  }, [item, activeItemId, editor])

  useEffect(() => {
    if (item && !item.title && !item.body && titleRef.current) {
      titleRef.current.focus()
    }
  }, [item, activeItemId])

  // Items linked from this one (organized todos extracted from this messy note)
  const linkedItems = useMemo(
    () => activeItemId ? getLinkedItems(items, activeItemId) : [],
    [items, activeItemId]
  )

  // Sub-items of the current item
  const subItems = useMemo(
    () => activeItemId ? getChildItems(items, activeItemId) : [],
    [items, activeItemId]
  )

  // Breadcrumbs for navigation context when viewing sub-items
  const breadcrumbs = useMemo(
    () => activeItemId ? getItemBreadcrumbs(items, activeItemId) : [],
    [items, activeItemId]
  )

  useEffect(() => {
    if (!noteJumpHighlight || noteJumpHighlight.noteId !== activeItemId) return undefined

    const timeoutId = window.setTimeout(() => {
      setNoteJumpHighlight(null)
    }, 2400)

    return () => window.clearTimeout(timeoutId)
  }, [activeItemId, noteJumpHighlight, setNoteJumpHighlight])

  if (!item) {
    return (
      <div className="editor-pane">
        <div className="empty-state">
          <StickyNote className="icon" />
          <h3>No item selected</h3>
          <p>Select an item or create a new one</p>
        </div>
      </div>
    )
  }

  return (
    <div className="editor-pane">
      <div className="editor-header">
        {breadcrumbs.length > 0 && (
          <div className="editor-breadcrumbs">
            {breadcrumbs.map((crumb, i) => (
              <span key={crumb.id} className="editor-breadcrumb">
                <button className="editor-breadcrumb-link" onClick={() => setActiveItem(crumb.id)}>
                  {crumb.title}
                </button>
                <ChevronRight style={{ width: 10, height: 10, color: 'var(--text-tertiary)' }} />
              </span>
            ))}
            <span className="editor-breadcrumb-current">{item.title || 'Untitled'}</span>
          </div>
        )}
        <div className="editor-header-top">
          <div className="editor-location">
            <span className="editor-location-label">Location</span>
            <select
              className="note-location-select"
              value={item.folderId || ''}
              onChange={(e) => {
                const newFolderId = e.target.value || null
                // Organized items must always have a folder
                if (!newFolderId && !item.messy) return
                moveItemToFolder(activeItemId, newFolderId)
              }}
            >
              {item.messy && <option value="">Messy Notes</option>}
              {availableFolders.map((folder) => (
                <option key={folder.id} value={folder.id}>
                  {folder.name}
                </option>
              ))}
            </select>
          </div>
          <div className="editor-badges">
            <button
              className={`editor-messy-toggle${item.messy ? ' active' : ''}`}
              onClick={() => toggleMessy(activeItemId)}
              title={item.messy ? 'Messy — click to mark as organized' : 'Organized — click to mark as messy'}
            >
              <PenLine style={{ width: 11, height: 11 }} />
              <span>Messy</span>
            </button>
            {item.createdBy === 'ai' && (
              <span className="editor-origin-badge ai">
                <Sparkles style={{ width: 11, height: 11 }} />
                <span>AI created</span>
              </span>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
          <button
            className="quick-add-type-toggle detail"
            onClick={() => toggleItemType(activeItemId)}
            title={item.type === 'note' ? 'Note — click to convert to todo' : 'Todo — click to convert to note'}
            style={{ marginTop: 4 }}
          >
            {item.type === 'todo' ? (
              <div className="round-check-placeholder" />
            ) : (
              <FileText size={16} style={{ color: 'var(--text-tertiary)' }} />
            )}
          </button>
          <input
            ref={titleRef}
            className="editor-title"
            type="text"
            value={item.title || ''}
            onChange={(e) => updateItem(activeItemId, { title: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                editor?.commands.focus('start')
              }
            }}
            placeholder="Untitled"
          />
        </div>
        <div className="editor-meta">
          <span>{formatDistanceToNow(item.updatedAt, { addSuffix: true })}</span>
          <span>&middot;</span>
          <span>{item.body ? item.body.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean).length : 0} words</span>
        </div>
      </div>

      <div className="editor-body">
        {noteJumpHighlight?.noteId === activeItemId && noteJumpHighlight.snippet && (
          <div className="note-jump-banner">
            <span className="note-jump-label">Jumped from organized item</span>
            <span>{noteJumpHighlight.snippet}</span>
          </div>
        )}

        <EditorContent editor={editor} />
        {editor && <FloatingToolbar editor={editor} />}
        {editor && <SlashCommandMenu editor={editor} />}

        {linkedItems.length > 0 && (
          <div className="editor-organized-items">
            <div className="editor-organized-header">
              <Sparkles style={{ width: 12, height: 12, color: 'var(--accent)' }} />
              <span>Organized from this note</span>
            </div>
            {linkedItems.map((linked) => {
              const folder = aiFolders.find((entry) => entry.id === linked.folderId)
              const linkedSubItems = getChildItems(items, linked.id)
              return (
                <div key={linked.id} className="editor-organized-item-group">
                  <div
                    className="editor-organized-item"
                    onClick={() => {
                      if (linked.folderId) setActiveFolder(linked.folderId)
                      setActiveItem(linked.id)
                    }}
                  >
                    <div className="editor-organized-item-row">
                      {linked.type === 'todo' ? (
                        <button
                          className={`round-check mini${linked.status === 'done' ? ' checked' : ''}`}
                          onClick={(e) => {
                            e.stopPropagation()
                            toggleItemDone(linked.id)
                          }}
                        />
                      ) : (
                        <FileText size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                      )}
                      <div className={`editor-organized-item-content${linked.status === 'done' ? ' done' : ''}`}>
                        {linked.title}
                      </div>
                    </div>
                    {folder && (
                      <div className="editor-organized-item-folder">
                        <FolderOpen style={{ width: 10, height: 10 }} />
                        {folder.name}
                      </div>
                    )}
                  </div>
                  {linkedSubItems.length > 0 && (
                    <div className="editor-organized-subitems">
                      {linkedSubItems.map((sub) => (
                        <div
                          key={sub.id}
                          className="editor-organized-subitem"
                          onClick={() => {
                            if (linked.folderId) setActiveFolder(linked.folderId)
                            setActiveItem(sub.id)
                          }}
                        >
                          {sub.type === 'todo' ? (
                            <button
                              className={`round-check mini${sub.status === 'done' ? ' checked' : ''}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                toggleItemDone(sub.id)
                              }}
                            />
                          ) : (
                            <FileText size={10} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
                          )}
                          <span className={`editor-organized-subitem-title${sub.status === 'done' ? ' done' : ''}`}>
                            {sub.title || 'Untitled'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}

        {/* Sub-items section */}
        <div className="editor-subitems">
          <div className="editor-subitems-header">
            <span>Sub-items</span>
            <span className="count">{subItems.length}</span>
            <button
              className="icon-btn"
              onClick={() => createSubItem(activeItemId)}
              title="Add sub-item"
              style={{ marginLeft: 'auto', width: 20, height: 20 }}
            >
              <Plus style={{ width: 12, height: 12 }} />
            </button>
          </div>
          {subItems.map((sub) => (
            <div
              key={sub.id}
              className={`editor-subitem${sub.type === 'todo' && sub.status === 'done' ? ' done' : ''}`}
              onClick={() => setActiveItem(sub.id)}
            >
              {sub.type === 'todo' ? (
                <button
                  className={`round-check mini${sub.status === 'done' ? ' checked' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation()
                    toggleItemDone(sub.id)
                  }}
                />
              ) : (
                <FileText size={12} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
              )}
              <span className="editor-subitem-title">{sub.title || 'Untitled'}</span>
              <ChevronRight style={{ width: 10, height: 10, color: 'var(--text-tertiary)', flexShrink: 0, marginLeft: 'auto' }} />
            </div>
          ))}
        </div>
      </div>

      {isOrganizing && (
        <div className="organizing-bar">
          <span className="dot" />
          organizing...
        </div>
      )}
    </div>
  )
}
