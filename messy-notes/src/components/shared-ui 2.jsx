import { useEffect, useRef, useState } from 'react'
import { Check, ChevronRight, FileText, FolderOpen, PenLine, StickyNote, Sparkles } from 'lucide-react'
import { toast } from 'sonner'
import useStore from '../store'
import { formatDueDate, getWorkspaceFolders, isDueDateOverdue } from '../lib/app-helpers'

export function WorkspacePills() {
  const workspaces = useStore((s) => s.workspaces)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const setActiveWorkspace = useStore((s) => s.setActiveWorkspace)

  return (
    <div className="workspace-pills">
      {workspaces.map((workspace) => (
        <button
          key={workspace}
          className={`workspace-pill${activeWorkspace === workspace ? ' active' : ''}`}
          onClick={() => setActiveWorkspace(workspace)}
        >
          {workspace === 'all' ? 'All' : workspace.charAt(0).toUpperCase() + workspace.slice(1)}
        </button>
      ))}
    </div>
  )
}

export function ViewToggle() {
  const listViewMode = useStore((s) => s.listViewMode)
  const setListViewMode = useStore((s) => s.setListViewMode)

  return (
    <div className="view-toggle">
      {['organized', 'messy', 'both'].map((mode) => (
        <button
          key={mode}
          className={`view-toggle-btn${listViewMode === mode ? ' active' : ''}`}
          onClick={() => setListViewMode(mode)}
        >
          {mode.charAt(0).toUpperCase() + mode.slice(1)}
        </button>
      ))}
    </div>
  )
}

export function RoundCheck({ checked, onClick }) {
  return (
    <button
      className={`round-check${checked ? ' checked' : ''}`}
      onClick={(e) => {
        e.stopPropagation()
        onClick?.()
      }}
    >
      <Check />
    </button>
  )
}

export function SidebarItem({
  icon,
  label,
  count,
  active,
  onClick,
  onContextMenu,
  depth = 0,
  expandable,
  expanded,
  onToggleExpand,
  trailing,
  style,
  folderId, // if set, this sidebar item accepts drops to file items into this folder
  onItemDrop, // optional custom drop handler (itemId) => void
}) {
  const [dragOver, setDragOver] = useState(false)
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)
  const depthClass = depth > 0 ? ` depth-${depth}` : ''

  const isDropTarget = folderId !== undefined || onItemDrop
  const dropHandlers = isDropTarget ? {
    onDragOver: (e) => {
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      setDragOver(true)
    },
    onDragLeave: () => setDragOver(false),
    onDrop: (e) => {
      e.preventDefault()
      setDragOver(false)
      const itemId = e.dataTransfer.getData('text/x-item-id')
      if (itemId) {
        if (onItemDrop) {
          onItemDrop(itemId)
        } else {
          moveItemToFolder(itemId, folderId || null)
        }
      }
    },
  } : {}

  return (
    <button
      className={`sidebar-item${active ? ' active' : ''}${depthClass}${dragOver ? ' drag-over' : ''}`}
      onClick={onClick}
      onContextMenu={onContextMenu}
      style={style}
      {...dropHandlers}
    >
      {icon}
      <span className="label">{label}</span>
      {trailing}
      {count !== undefined && count > 0 && <span className="count">{count}</span>}
      {expandable && (
        <button
          className={`list-item-expand${expanded ? ' expanded' : ''}`}
          onClick={onToggleExpand}
        >
          <ChevronRight className="icon" />
        </button>
      )}
    </button>
  )
}

export function PaneListItem({
  active,
  title,
  onClick,
  checkboxState = null,
  onToggleCheck,
  dueDate,
  done,
  trailing,
  children,
  expandable,
  expanded,
  onToggleExpand,
  origin, // 'ai' | 'messy' | null — for subtle origin indicator
  itemId, // if set, item is draggable AND a drop target for nesting
}) {
  const [nestDragOver, setNestDragOver] = useState(false)
  const nestTimerRef = useRef(null)
  const moveItemToParent = useStore((s) => s.moveItemToParent)

  const dragHandlers = itemId ? {
    draggable: true,
    onDragStart: (e) => {
      e.dataTransfer.setData('text/x-item-id', itemId)
      e.dataTransfer.effectAllowed = 'move'
      e.currentTarget.style.opacity = '0.5'
    },
    onDragEnd: (e) => {
      e.currentTarget.style.opacity = '1'
      setNestDragOver(false)
      clearTimeout(nestTimerRef.current)
    },
    onDragOver: (e) => {
      const draggedId = e.dataTransfer.types.includes('text/x-item-id')
      if (!draggedId) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      if (!nestDragOver) setNestDragOver(true)
      clearTimeout(nestTimerRef.current)
      nestTimerRef.current = setTimeout(() => setNestDragOver(false), 150)
    },
    onDragLeave: () => {
      setNestDragOver(false)
      clearTimeout(nestTimerRef.current)
    },
    onDrop: (e) => {
      e.preventDefault()
      e.stopPropagation()
      setNestDragOver(false)
      clearTimeout(nestTimerRef.current)
      const draggedId = e.dataTransfer.getData('text/x-item-id')
      if (draggedId && draggedId !== itemId) {
        moveItemToParent(draggedId, itemId)
      }
    },
  } : {}

  return (
    <div>
      <div
        className={`note-item pane-list-item${active ? ' active' : ''}${done ? ' done' : ''}${nestDragOver ? ' nest-drag-over' : ''}`}
        onClick={onClick}
        {...dragHandlers}
      >
        <div className="pane-list-item-row">
          {checkboxState !== null ? (
            <RoundCheck checked={checkboxState} onClick={onToggleCheck} />
          ) : (
            <FileText size={14} style={{ color: 'var(--text-tertiary)', flexShrink: 0 }} />
          )}

          <div className="pane-list-item-body">
            <div className="pane-list-item-top">
              <div className="note-item-title">{title}</div>
              {origin === 'ai' && (
                <Sparkles style={{ width: 10, height: 10, color: 'var(--accent)', flexShrink: 0 }} />
              )}
              {origin === 'messy' && (
                <PenLine style={{ width: 10, height: 10, color: 'var(--text-tertiary)', flexShrink: 0 }} />
              )}
              {dueDate && (
                <span className={`date-badge${isDueDateOverdue(dueDate) ? ' overdue' : ''}`}>
                  {formatDueDate(dueDate)}
                </span>
              )}
              {trailing}
            </div>
          </div>

          {expandable && (
            <button
              className={`list-item-expand${expanded ? ' expanded' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                onToggleExpand?.()
              }}
            >
              <ChevronRight className="icon" />
            </button>
          )}
        </div>
      </div>
      {expanded && children && <div className="list-item-children">{children}</div>}
    </div>
  )
}

export function QuickAdd({ onAdd, placeholder = '+ New item' }) {
  const [value, setValue] = useState('')
  const quickAddType = useStore((s) => s.quickAddType)
  const toggleQuickAddType = useStore((s) => s.toggleQuickAddType)

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && value.trim()) {
      onAdd(value.trim(), quickAddType)
      setValue('')
    }
  }

  return (
    <div className="quick-add">
      <button
        className="quick-add-type-toggle"
        onClick={toggleQuickAddType}
        title={quickAddType === 'todo' ? 'Creating todo — click for note' : 'Creating note — click for todo'}
      >
        {quickAddType === 'todo' ? (
          <div className="round-check-placeholder" />
        ) : (
          <FileText size={14} style={{ color: 'var(--text-tertiary)' }} />
        )}
      </button>
      <input
        type="text"
        placeholder={quickAddType === 'todo' ? '+ New todo' : '+ New note'}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  )
}

export function DetailEmptyState({ title, hint }) {
  return (
    <div className="editor-pane">
      <div className="empty-state">
        <Sparkles className="icon" />
        <h3>{title}</h3>
        <p>{hint}</p>
      </div>
    </div>
  )
}

export function MoveToFolderPicker({ open, onClose }) {
  const [filter, setFilter] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const inputRef = useRef(null)

  const activeItemId = useStore((s) => s.activeItemId)
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)
  const updateItem = useStore((s) => s.updateItem)

  const item = items.find((i) => i.id === activeItemId)
  const folders = getWorkspaceFolders(aiFolders, activeWorkspace)

  // Build options: Messy Notes (only for messy items) + all folders
  const options = []
  if (item?.messy) {
    options.push({ id: null, name: 'Messy Notes', icon: '📝' })
  }
  options.push(...folders.map((f) => ({ id: f.id, name: f.name, icon: f.icon || '📁' })))

  const filtered = filter.trim()
    ? options.filter((opt) => opt.name.toLowerCase().includes(filter.toLowerCase()))
    : options

  useEffect(() => {
    if (open && inputRef.current) {
      setFilter('')
      setSelectedIndex(0)
      inputRef.current.focus()
    }
  }, [open])

  useEffect(() => {
    setSelectedIndex(0)
  }, [filter])

  if (!open || !item) return null

  const handleSelect = (option) => {
    if (option.id === null) {
      // Move to Messy Notes
      moveItemToFolder(activeItemId, null)
      updateItem(activeItemId, { messy: true })
      toast('Moved to Messy Notes')
    } else {
      moveItemToFolder(activeItemId, option.id)
      toast(`Moved to ${option.name}`)
    }
    onClose()
  }

  const handleKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((i) => (i + 1) % filtered.length)
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((i) => (i - 1 + filtered.length) % filtered.length)
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (filtered[selectedIndex]) handleSelect(filtered[selectedIndex])
    } else if (e.key === 'Escape') {
      e.preventDefault()
      onClose()
    }
  }

  return (
    <div className="command-backdrop" onClick={onClose}>
      <div className="command-dialog move-picker" onClick={(e) => e.stopPropagation()}>
        <input
          ref={inputRef}
          className="move-picker-input"
          type="text"
          placeholder="Move to folder..."
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          onKeyDown={handleKeyDown}
        />
        <div className="move-picker-list">
          {filtered.length === 0 ? (
            <div className="move-picker-empty">No folders match</div>
          ) : (
            filtered.map((option, i) => (
              <button
                key={option.id || 'messy'}
                className={`move-picker-item${i === selectedIndex ? ' selected' : ''}${item.folderId === option.id ? ' current' : ''}`}
                onClick={() => handleSelect(option)}
                onMouseEnter={() => setSelectedIndex(i)}
              >
                <span className="move-picker-icon">
                  {option.id === null
                    ? <StickyNote style={{ width: 14, height: 14, color: 'var(--text-tertiary)' }} />
                    : <span style={{ fontSize: 14 }}>{option.icon}</span>}
                </span>
                <span>{option.name}</span>
                {item.folderId === option.id && (
                  <span className="move-picker-current">current</span>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
