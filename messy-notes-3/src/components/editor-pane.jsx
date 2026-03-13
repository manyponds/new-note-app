import { useEffect, useMemo, useRef, useState } from 'react'
import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Placeholder from '@tiptap/extension-placeholder'
import TaskList from '@tiptap/extension-task-list'
import TaskItem from '@tiptap/extension-task-item'
import Highlight from '@tiptap/extension-highlight'
import Link from '@tiptap/extension-link'
import Typography from '@tiptap/extension-typography'
import Image from '@tiptap/extension-image'
import Underline from '@tiptap/extension-underline'
import { formatDistanceToNow } from 'date-fns'
import {
  ArrowUpRight,
  CalendarDays,
  CheckSquare,
  ChevronRight,
  Clock3,
  Code,
  Eye,
  EyeOff,
  FileText,
  Flag,
  FolderOpen,
  Heading1,
  Heading2,
  Highlighter,
  History,
  ImagePlus,
  Italic,
  Link2,
  List,
  ListOrdered,
  MoreHorizontal,
  PenLine,
  Plus,
  Quote,
  Sparkles,
  StickyNote,
  Strikethrough,
  Tag,
  Underline as UnderlineIcon,
  Bold,
} from 'lucide-react'
import useStore from '../store'
import { scheduleOrganize } from '../ai'
import {
  getChildItems,
  getItemBreadcrumbs,
  getItemSourceLinks,
  getLinkedItems,
  getNoteCoverage,
  getWorkspaceFolders,
  parseChecklistItems,
} from '../lib/app-helpers'

function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(reader.result)
    reader.onerror = reject
    reader.readAsDataURL(file)
  })
}

function SlashCommandMenu({ editor }) {
  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState(null)
  const [filter, setFilter] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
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

  const filtered = commands.filter((command) => command.label.toLowerCase().includes(filter.toLowerCase()))

  useEffect(() => {
    if (!editor) return undefined

    const handleKeyDown = (view, event) => {
      if (!open) return false
      if (filtered.length === 0) return false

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

    const previousHandler = editor.view.props.handleKeyDown
    editor.view.setProps({
      handleKeyDown: (view, event) => {
        if (handleKeyDown(view, event)) return true
        return previousHandler?.(view, event) || false
      },
    })

    return () => {
      if (editor.view && !editor.isDestroyed) {
        editor.view.setProps({ handleKeyDown: previousHandler || (() => false) })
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
    <div className="slash-menu" style={{ position: 'absolute', top: pos.top, left: pos.left, zIndex: 100 }}>
      {filtered.map((command, index) => (
        <button
          key={command.label}
          className={`slash-menu-item${index === selectedIndex ? ' selected' : ''}`}
          onMouseDown={(event) => {
            event.preventDefault()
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

function FloatingToolbar({ editor, onAttachImage }) {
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
    { icon: UnderlineIcon, cmd: () => editor.chain().focus().toggleUnderline().run(), active: editor.isActive('underline') },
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
    'divider',
    { icon: ImagePlus, cmd: onAttachImage, active: false },
  ]

  return (
    <div className="bubble-menu" style={{ position: 'fixed', top: pos.top, left: pos.left, transform: 'translateX(-50%)' }}>
      {actions.map((action, index) =>
        action === 'divider' ? (
          <div key={index} className="bubble-divider" />
        ) : (
          <button
            key={index}
            onMouseDown={(event) => {
              event.preventDefault()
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

function PillDropdown({ icon: Icon, label, children, hasValue }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const handleClick = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  return (
    <div className="pill-dropdown-anchor" ref={ref}>
      <button
        className={`editor-meta-pill${hasValue ? ' has-value' : ' muted'}`}
        onClick={() => setOpen(!open)}
      >
        <Icon style={{ width: 11, height: 11 }} />
        <span>{label}</span>
      </button>
      {open && (
        <div className="pill-dropdown">
          {typeof children === 'function' ? children(() => setOpen(false)) : children}
        </div>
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
  const setActiveView = useStore((s) => s.setActiveView)
  const previewMode = useStore((s) => s.previewMode)
  const togglePreviewMode = useStore((s) => s.togglePreviewMode)

  const item = items.find((entry) => entry.id === activeItemId)
  const titleRef = useRef(null)
  const fileInputRef = useRef(null)
  const skipNextUpdate = useRef(false)
  const jumpTimeoutRef = useRef(null)

  const [lightboxSrc, setLightboxSrc] = useState(null)
  const [tagsDraft, setTagsDraft] = useState(() => item?.tags?.join(', ') || '')

  const availableFolders = item ? getWorkspaceFolders(aiFolders, activeWorkspace) : []
  const currentFolder = item?.folderId ? aiFolders.find((f) => f.id === item.folderId) : null
  const linkedItems = useMemo(() => activeItemId ? getLinkedItems(items, activeItemId) : [], [items, activeItemId])
  const subItems = useMemo(() => activeItemId ? getChildItems(items, activeItemId) : [], [items, activeItemId])
  const breadcrumbs = useMemo(() => activeItemId ? getItemBreadcrumbs(items, activeItemId) : [], [items, activeItemId])
  const noteCoverage = useMemo(() => item?.type === 'note' ? getNoteCoverage(item, items) : null, [item, items])
  const checklistItems = useMemo(() => parseChecklistItems(item?.body || ''), [item?.body])
  const sourceEntries = useMemo(() => {
    if (!item) return []
    return getItemSourceLinks(item)
      .map((link) => {
        const sourceItem = items.find((entry) => entry.id === link.sourceItemId)
        if (!sourceItem) return null
        return { sourceItem, link }
      })
      .filter(Boolean)
  }, [item, items])

  const insertImage = async (file) => {
    if (!file || !editor) return
    const src = await fileToDataUrl(file)
    editor.chain().focus().setImage({ src, alt: file.name || 'Image' }).run()
  }

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ heading: { levels: [1, 2, 3] } }),
      Placeholder.configure({ placeholder: 'Start writing...' }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Highlight,
      Link.configure({ openOnClick: false }),
      Typography,
      Image.configure({ allowBase64: true }),
      Underline,
    ],
    content: item?.body || '',
    onUpdate: ({ editor: nextEditor }) => {
      if (skipNextUpdate.current) {
        skipNextUpdate.current = false
        return
      }
      if (activeItemId) {
        updateItem(activeItemId, { body: nextEditor.getHTML() })
        if (item?.messy) scheduleOrganize()
      }
    },
    editorProps: {
      attributes: { class: 'tiptap' },
      handlePaste: (_view, event) => {
        const imageItem = Array.from(event.clipboardData?.items || []).find((candidate) => candidate.type.startsWith('image/'))
        const file = imageItem?.getAsFile?.()
        if (!file) return false
        event.preventDefault()
        insertImage(file)
        return true
      },
      handleDrop: (_view, event) => {
        const file = Array.from(event.dataTransfer?.files || []).find((candidate) => candidate.type.startsWith('image/'))
        if (!file) return false
        event.preventDefault()
        insertImage(file)
        return true
      },
      handleClick: (_view, _pos, event) => {
        if (event.target instanceof HTMLImageElement) {
          setLightboxSrc(event.target.currentSrc || event.target.src)
          return true
        }
        return false
      },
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
  }, [editor, item, activeItemId])

  useEffect(() => {
    if (item && !item.title && !item.body && titleRef.current) {
      titleRef.current.focus()
    }
  }, [item, activeItemId])

  useEffect(() => {
    if (!editor || !item) return

    const root = editor.view.dom
    const blocks = Array.from(root.querySelectorAll('p, li, h1, h2, h3, blockquote, pre'))
    blocks.forEach((block) => {
      block.removeAttribute('data-source-covered')
      block.classList.remove('source-jump-target')
    })

    if (noteCoverage) {
      noteCoverage.coveredIndexes.forEach((index) => {
        if (blocks[index]) blocks[index].setAttribute('data-source-covered', 'true')
      })
    }

    if (noteJumpHighlight?.noteId === item.id) {
      const targetIndex = noteJumpHighlight.sourceRange?.startBlock
      const targetSnippet = noteJumpHighlight.snippet || ''
      const targetBlock = blocks[targetIndex] || blocks.find((block) => block.textContent?.includes(targetSnippet))

      if (targetBlock) {
        targetBlock.classList.add('source-jump-target')
        targetBlock.scrollIntoView({ block: 'center', behavior: 'smooth' })
        window.clearTimeout(jumpTimeoutRef.current)
        jumpTimeoutRef.current = window.setTimeout(() => {
          targetBlock.classList.remove('source-jump-target')
        }, 2200)
      }
    }
  }, [editor, item, noteCoverage, noteJumpHighlight])

  useEffect(() => {
    if (!noteJumpHighlight || noteJumpHighlight.noteId !== activeItemId) return undefined
    const timeoutId = window.setTimeout(() => setNoteJumpHighlight(null), 2400)
    return () => window.clearTimeout(timeoutId)
  }, [activeItemId, noteJumpHighlight, setNoteJumpHighlight])

  if (!item) {
    return (
      <div className="editor-pane">
        <div className="editor-paper">
          <div className="empty-state">
            <StickyNote className="icon" />
            <h3>No item selected</h3>
            <p>Select an item or create a new one</p>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="editor-pane">
      <div className="editor-paper">
      <div className="editor-header">
        {breadcrumbs.length > 0 && (
          <div className="editor-breadcrumbs">
            {breadcrumbs.map((crumb) => (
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

        {(item.title || item.body) && (
          <div className="editor-badges">
            <PillDropdown
              icon={FolderOpen}
              label={currentFolder?.name || (item.messy ? 'Messy Notes' : 'No folder')}
              hasValue={true}
            >
              {(close) => (
                <>
                  {item.messy && (
                    <button
                      className={`pill-dropdown-item${!item.folderId ? ' active' : ''}`}
                      onClick={() => { moveItemToFolder(activeItemId, null); close() }}
                    >
                      Messy Notes
                    </button>
                  )}
                  {availableFolders.map((f) => (
                    <button
                      key={f.id}
                      className={`pill-dropdown-item${item.folderId === f.id ? ' active' : ''}`}
                      onClick={() => { moveItemToFolder(activeItemId, f.id); close() }}
                    >
                      {f.name}
                    </button>
                  ))}
                </>
              )}
            </PillDropdown>

            <PillDropdown
              icon={Flag}
              label={(item.priority || 'normal').charAt(0).toUpperCase() + (item.priority || 'normal').slice(1)}
              hasValue={item.priority && item.priority !== 'normal'}
            >
              {(close) => (
                <>
                  {['high', 'normal', 'low'].map((p) => (
                    <button
                      key={p}
                      className={`pill-dropdown-item${(item.priority || 'normal') === p ? ' active' : ''}`}
                      onClick={() => { updateItem(activeItemId, { priority: p }); close() }}
                    >
                      {p.charAt(0).toUpperCase() + p.slice(1)}
                    </button>
                  ))}
                </>
              )}
            </PillDropdown>

            <PillDropdown
              icon={CheckSquare}
              label={(item.status || 'open').replace('-', ' ').replace(/^\w/, (c) => c.toUpperCase())}
              hasValue={item.status && item.status !== 'open'}
            >
              {(close) => (
                <>
                  {[['open', 'Open'], ['in-progress', 'In progress'], ['blocked', 'Blocked'], ['done', 'Done']].map(([val, lbl]) => (
                    <button
                      key={val}
                      className={`pill-dropdown-item${(item.status || 'open') === val ? ' active' : ''}`}
                      onClick={() => { updateItem(activeItemId, { status: val }); close() }}
                    >
                      {lbl}
                    </button>
                  ))}
                </>
              )}
            </PillDropdown>

            <PillDropdown
              icon={CalendarDays}
              label={item.dueDate || 'No date'}
              hasValue={!!item.dueDate}
            >
              {(close) => (
                <input
                  className="pill-dropdown-date"
                  type="date"
                  value={item.dueDate || ''}
                  autoFocus
                  onChange={(e) => { updateItem(activeItemId, { dueDate: e.target.value || null }); if (e.target.value) close() }}
                />
              )}
            </PillDropdown>

            <PillDropdown
              icon={Tag}
              label={tagsDraft || 'Tags'}
              hasValue={!!tagsDraft}
            >
              {() => (
                <input
                  className="pill-dropdown-input"
                  value={tagsDraft}
                  placeholder="comma, separated, tags"
                  autoFocus
                  onChange={(e) => setTagsDraft(e.target.value)}
                  onBlur={() => updateItem(activeItemId, { tags: tagsDraft })}
                  onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); updateItem(activeItemId, { tags: tagsDraft }) } }}
                />
              )}
            </PillDropdown>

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
            {item.type === 'note' && noteCoverage?.totalBlocks > 0 && (
              <span className="editor-origin-badge">
                <Link2 style={{ width: 11, height: 11 }} />
                <span>{noteCoverage.coveredBlocks}/{noteCoverage.totalBlocks} blocks covered</span>
              </span>
            )}
            <button className="editor-meta-pill" onClick={togglePreviewMode}>
              {previewMode ? <EyeOff style={{ width: 11, height: 11 }} /> : <Eye style={{ width: 11, height: 11 }} />}
              <span>{previewMode ? 'Edit' : 'Preview'}</span>
            </button>
            <button className="editor-meta-pill" onClick={() => fileInputRef.current?.click()}>
              <ImagePlus style={{ width: 11, height: 11 }} />
              <span>Attach</span>
            </button>
          </div>
        )}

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
            onChange={(event) => updateItem(activeItemId, { title: event.target.value })}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault()
                editor?.commands.focus('start')
              }
            }}
            placeholder="Untitled"
          />
        </div>

        {(item.title || item.body) && (
          <div className="editor-meta">
            <span>{formatDistanceToNow(item.updatedAt, { addSuffix: true })}</span>
            <span>&middot;</span>
            <span>{item.body ? item.body.replace(/<[^>]*>/g, '').split(/\s+/).filter(Boolean).length : 0} words</span>
          </div>
        )}
      </div>

      <div className="editor-body">
        {noteJumpHighlight?.noteId === activeItemId && noteJumpHighlight.snippet && (
          <div className="note-jump-banner">
            <span className="note-jump-label">Jumped from linked source</span>
            <span>{noteJumpHighlight.snippet}</span>
          </div>
        )}

        {previewMode ? (
          <div className="editor-preview tiptap" dangerouslySetInnerHTML={{ __html: item.body || '<p></p>' }} />
        ) : (
          <>
            <EditorContent editor={editor} />
            {editor && <FloatingToolbar editor={editor} onAttachImage={() => fileInputRef.current?.click()} />}
            {editor && <SlashCommandMenu editor={editor} />}
          </>
        )}

        {sourceEntries.length > 0 && (
          <div className="editor-linked-sources">
            <div className="editor-organized-header">
              <Link2 style={{ width: 12, height: 12, color: 'var(--accent)' }} />
              <span>Linked source notes</span>
            </div>
            {sourceEntries.map(({ sourceItem, link }) => (
              <button
                key={`${sourceItem.id}-${link.sourceSnippet || 'source'}`}
                className="editor-source-card"
                onClick={() => {
                  if (sourceItem.messy) setActiveView('notes')
                  else if (sourceItem.folderId) setActiveFolder(sourceItem.folderId)
                  else setActiveView('all')
                  setActiveItem(sourceItem.id)
                  setNoteJumpHighlight({
                    noteId: sourceItem.id,
                    snippet: link.sourceSnippet || sourceItem.title || 'Source note',
                    sourceRange: link.sourceRange || null,
                  })
                }}
              >
                <div className="editor-source-title-row">
                  <span className="editor-source-title">{sourceItem.title || 'Untitled'}</span>
                  <ArrowUpRight style={{ width: 12, height: 12 }} />
                </div>
                {link.sourceSnippet && (
                  <div className="editor-source-snippet">{link.sourceSnippet}</div>
                )}
              </button>
            ))}
          </div>
        )}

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
                          onClick={(event) => {
                            event.stopPropagation()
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
                              onClick={(event) => {
                                event.stopPropagation()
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

        {subItems.length > 0 && (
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
                  onClick={(event) => {
                    event.stopPropagation()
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

          {item.type === 'note' && checklistItems.length > 0 && (
            <div className="editor-checklist-projection">
              <div className="editor-organized-header">
                <Clock3 style={{ width: 12, height: 12, color: 'var(--accent)' }} />
                <span>Checklist items in note</span>
              </div>
              {checklistItems.map((checkItem) => (
                <div key={checkItem.id} className={`editor-subitem${checkItem.checked ? ' done' : ''}`}>
                  <button className={`round-check mini${checkItem.checked ? ' checked' : ''}`} disabled />
                  <span className="editor-subitem-title">{checkItem.text}</span>
                  <button
                    className="folder-item-action"
                    onClick={() => {
                      setNoteJumpHighlight({
                        noteId: item.id,
                        snippet: checkItem.text,
                        sourceRange: null,
                      })
                    }}
                  >
                    Jump
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
        )}

        {Array.isArray(item.history) && item.history.length > 0 && (
          <div className="editor-history">
            <div className="editor-organized-header">
              <History style={{ width: 12, height: 12, color: 'var(--accent)' }} />
              <span>Recent changes</span>
            </div>
            {item.history.slice(0, 8).map((entry) => (
              <div key={entry.id} className="editor-history-item">
                <div className="editor-history-copy">
                  <strong>{entry.field}</strong>
                  <span>{entry.from ? `${entry.from} → ` : ''}{entry.to || 'updated'}</span>
                </div>
                <div className="editor-history-meta">
                  {entry.actor} · {formatDistanceToNow(entry.at, { addSuffix: true })}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        style={{ display: 'none' }}
        onChange={(event) => {
          const file = event.target.files?.[0]
          if (file) insertImage(file)
          event.target.value = ''
        }}
      />

      {lightboxSrc && (
        <div className="image-lightbox" onClick={() => setLightboxSrc(null)}>
          <img src={lightboxSrc} alt="Preview" className="image-lightbox-image" />
        </div>
      )}

      {isOrganizing && (
        <div className="organizing-bar">
          <span className="dot" />
          organizing...
        </div>
      )}
      </div>
    </div>
  )
}
