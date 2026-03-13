import { useMemo, useState } from 'react'
import {
  Check,
  ChevronRight,
  FileText,
  PenLine,
  Plus,
  Sparkles,
  StickyNote,
  Trash2,
} from 'lucide-react'
import { toast } from 'sonner'
import useStore from '../store'
import { formatDueDate, getWorkspaceFolders, isDueDateOverdue } from '../lib/app-helpers'

const SORT_LABELS = {
  date: 'Recently edited',
  dueDate: 'Due date',
  priority: 'Priority',
  status: 'Status',
  alphabetical: 'Alphabetical',
  manual: 'Manual',
}

function getDropPosition(rect, point, axis = 'y') {
  const size = axis === 'x' ? rect.width : rect.height
  const offset = axis === 'x' ? point - rect.left : point - rect.top
  const ratio = size === 0 ? 0.5 : offset / size

  if (ratio < 0.25) return 'before'
  if (ratio > 0.75) return 'after'
  return 'inside'
}

function WorkspaceManager({ onClose }) {
  const workspaces = useStore((s) => s.workspaces)
  const addWorkspace = useStore((s) => s.addWorkspace)
  const renameWorkspace = useStore((s) => s.renameWorkspace)
  const deleteWorkspace = useStore((s) => s.deleteWorkspace)
  const setActiveWorkspace = useStore((s) => s.setActiveWorkspace)

  const [drafts, setDrafts] = useState(() => Object.fromEntries(workspaces.map((workspace) => [workspace, workspace])))
  const [newWorkspace, setNewWorkspace] = useState('')

  return (
    <div className="command-backdrop" onClick={onClose}>
      <div className="command-dialog workspace-manager" onClick={(event) => event.stopPropagation()}>
        <div className="workspace-manager-header">
          <div>
            <div className="workspace-manager-title">Workspaces</div>
            <div className="workspace-manager-hint">Rename, reorder, or add workspace scopes.</div>
          </div>
        </div>

        <div className="workspace-manager-list">
          {workspaces.map((workspace) => {
            const isLocked = workspace === 'all'
            const draft = drafts[workspace] ?? workspace

            return (
              <div key={workspace} className="workspace-manager-row">
                <input
                  className="settings-input"
                  value={draft}
                  disabled={isLocked}
                  onChange={(event) => setDrafts((current) => ({ ...current, [workspace]: event.target.value }))}
                />
                {!isLocked && (
                  <button
                    className="folder-item-action"
                    onClick={() => {
                      const next = draft.trim().toLowerCase()
                      if (!next || next === workspace) return
                      renameWorkspace(workspace, next)
                      toast(`Renamed to ${next}`)
                    }}
                  >
                    Save
                  </button>
                )}
                {!isLocked && (
                  <button
                    className="folder-item-action danger"
                    onClick={() => {
                      deleteWorkspace(workspace)
                      toast(`Deleted ${workspace}`)
                    }}
                  >
                    <Trash2 style={{ width: 12, height: 12 }} />
                    Delete
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <div className="workspace-manager-add">
          <input
            className="settings-input"
            value={newWorkspace}
            placeholder="New workspace..."
            onChange={(event) => setNewWorkspace(event.target.value)}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' || !newWorkspace.trim()) return
              const name = addWorkspace(newWorkspace)
              if (name) {
                setActiveWorkspace(name)
                toast(`Added ${name}`)
                setNewWorkspace('')
              }
            }}
          />
          <button
            className="folder-item-action"
            onClick={() => {
              const name = addWorkspace(newWorkspace)
              if (name) {
                setActiveWorkspace(name)
                toast(`Added ${name}`)
                setNewWorkspace('')
              }
            }}
          >
            <Plus style={{ width: 12, height: 12 }} />
            Add
          </button>
        </div>
      </div>
    </div>
  )
}

export function WorkspacePills() {
  const workspaces = useStore((s) => s.workspaces)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const setActiveWorkspace = useStore((s) => s.setActiveWorkspace)
  const moveWorkspaceRelative = useStore((s) => s.moveWorkspaceRelative)

  const [dropState, setDropState] = useState(null)
  const [managerOpen, setManagerOpen] = useState(false)

  return (
    <>
      <div className="workspace-pills-wrap">
        <div className="workspace-pills">
          {workspaces.map((workspace) => (
            <button
              key={workspace}
              draggable
              className={`workspace-pill${activeWorkspace === workspace ? ' active' : ''}${dropState?.target === workspace ? ` drag-${dropState.position}` : ''}`}
              onClick={() => setActiveWorkspace(workspace)}
              onDragStart={(event) => {
                event.dataTransfer.setData('text/x-workspace-name', workspace)
                event.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes('text/x-workspace-name')) return
                event.preventDefault()
                setDropState({
                  target: workspace,
                  position: getDropPosition(event.currentTarget.getBoundingClientRect(), event.clientX, 'x') === 'inside'
                    ? 'after'
                    : getDropPosition(event.currentTarget.getBoundingClientRect(), event.clientX, 'x'),
                })
              }}
              onDragLeave={() => {
                setDropState((current) => current?.target === workspace ? null : current)
              }}
              onDrop={(event) => {
                event.preventDefault()
                const dragged = event.dataTransfer.getData('text/x-workspace-name')
                if (dragged && dragged !== workspace && dropState?.position) {
                  moveWorkspaceRelative(dragged, workspace, dropState.position)
                }
                setDropState(null)
              }}
              onDragEnd={() => setDropState(null)}
            >
              {workspace === 'all' ? 'All' : workspace.charAt(0).toUpperCase() + workspace.slice(1)}
            </button>
          ))}
        </div>

        <button
          className="icon-btn workspace-pill-action"
          onClick={() => setManagerOpen(true)}
          title="Manage workspaces"
        >
          <Plus className="icon" />
        </button>
      </div>

      {managerOpen && <WorkspaceManager onClose={() => setManagerOpen(false)} />}
    </>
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

export function ListSortControl({ options = ['date', 'dueDate', 'priority', 'status', 'alphabetical', 'manual'] }) {
  const listSortBy = useStore((s) => s.listSortBy)
  const setListSortBy = useStore((s) => s.setListSortBy)

  return (
    <select
      className="folder-sort-select"
      value={listSortBy}
      onChange={(event) => setListSortBy(event.target.value)}
      title="Sort list"
    >
      {options.map((option) => (
        <option key={option} value={option}>
          {SORT_LABELS[option] || option}
        </option>
      ))}
    </select>
  )
}

export function RoundCheck({ checked, onClick }) {
  return (
    <button
      className={`round-check${checked ? ' checked' : ''}`}
      onClick={(event) => {
        event.stopPropagation()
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
  folderId,
  onItemDrop,
  onFolderDropPosition,
}) {
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)
  const [dragOver, setDragOver] = useState(false)
  const [folderDropPosition, setFolderDropPosition] = useState(null)

  const depthClass = depth > 0 ? ` depth-${depth}` : ''

  return (
    <div
      className={`sidebar-item${active ? ' active' : ''}${depthClass}${dragOver ? ' drag-over' : ''}${folderDropPosition ? ` drag-${folderDropPosition}` : ''}`}
      onClick={onClick}
      onContextMenu={onContextMenu}
      style={style}
      draggable={Boolean(folderId)}
      onDragStart={(event) => {
        if (!folderId) return
        event.dataTransfer.setData('text/x-folder-id', folderId)
        event.dataTransfer.effectAllowed = 'move'
      }}
      onDragOver={(event) => {
        const isFolderDrag = event.dataTransfer.types.includes('text/x-folder-id')
        const isItemDrag = event.dataTransfer.types.includes('text/x-item-id')
        if (!isFolderDrag && !isItemDrag) return

        event.preventDefault()
        if (isItemDrag) {
          setDragOver(true)
        }

        if (isFolderDrag && folderId) {
          setFolderDropPosition(getDropPosition(event.currentTarget.getBoundingClientRect(), event.clientY))
        }
      }}
      onDragLeave={() => {
        setDragOver(false)
        setFolderDropPosition(null)
      }}
      onDrop={(event) => {
        event.preventDefault()
        setDragOver(false)

        const draggedItemId = event.dataTransfer.getData('text/x-item-id')
        if (draggedItemId) {
          if (onItemDrop) onItemDrop(draggedItemId)
          else moveItemToFolder(draggedItemId, folderId || null)
        }

        const draggedFolderId = event.dataTransfer.getData('text/x-folder-id')
        if (draggedFolderId && folderId && draggedFolderId !== folderId && onFolderDropPosition && folderDropPosition) {
          onFolderDropPosition(draggedFolderId, folderId, folderDropPosition)
        }

        setFolderDropPosition(null)
      }}
      onDragEnd={() => {
        setDragOver(false)
        setFolderDropPosition(null)
      }}
      role="button"
      tabIndex={0}
    >
      {icon}
      <span className="label">{label}</span>
      {trailing}
      {count !== undefined && count > 0 && <span className="count">{count}</span>}
      {expandable && (
        <button
          className={`list-item-expand${expanded ? ' expanded' : ''}`}
          onClick={(event) => {
            event.stopPropagation()
            onToggleExpand?.(event)
          }}
        >
          <ChevronRight className="icon" />
        </button>
      )}
    </div>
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
  origin,
  itemId,
}) {
  const moveItemToParent = useStore((s) => s.moveItemToParent)
  const moveItemRelative = useStore((s) => s.moveItemRelative)
  const [dropPosition, setDropPosition] = useState(null)

  return (
    <div>
      <div
        className={`note-item pane-list-item${active ? ' active' : ''}${done ? ' done' : ''}${dropPosition ? ` drag-${dropPosition}` : ''}`}
        onClick={onClick}
        draggable={Boolean(itemId)}
        onDragStart={(event) => {
          if (!itemId) return
          event.dataTransfer.setData('text/x-item-id', itemId)
          event.dataTransfer.effectAllowed = 'move'
          event.currentTarget.style.opacity = '0.5'
        }}
        onDragEnd={(event) => {
          event.currentTarget.style.opacity = '1'
          setDropPosition(null)
        }}
        onDragOver={(event) => {
          if (!event.dataTransfer.types.includes('text/x-item-id') || !itemId) return
          event.preventDefault()
          setDropPosition(getDropPosition(event.currentTarget.getBoundingClientRect(), event.clientY))
        }}
        onDragLeave={() => setDropPosition(null)}
        onDrop={(event) => {
          event.preventDefault()
          event.stopPropagation()
          const draggedId = event.dataTransfer.getData('text/x-item-id')
          if (!draggedId || !itemId || draggedId === itemId || !dropPosition) {
            setDropPosition(null)
            return
          }

          if (dropPosition === 'inside') moveItemToParent(draggedId, itemId)
          else moveItemRelative(draggedId, itemId, dropPosition)

          setDropPosition(null)
        }}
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
              onClick={(event) => {
                event.stopPropagation()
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

  const handleKeyDown = (event) => {
    if (event.key === 'Enter' && value.trim()) {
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
        placeholder={placeholder === '+ New item' ? (quickAddType === 'todo' ? '+ New todo' : '+ New note') : placeholder}
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={handleKeyDown}
      />
    </div>
  )
}

export function DetailEmptyState({ title, hint }) {
  return (
    <div className="editor-pane">
      <div className="editor-paper">
        <div className="empty-state">
          <Sparkles className="icon" />
          <h3>{title}</h3>
          <p>{hint}</p>
        </div>
      </div>
    </div>
  )
}

export function MoveToFolderPicker({ onClose }) {
  const [filter, setFilter] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)

  const activeItemId = useStore((s) => s.activeItemId)
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)
  const updateItem = useStore((s) => s.updateItem)

  const item = items.find((entry) => entry.id === activeItemId)
  const folders = getWorkspaceFolders(aiFolders, activeWorkspace)

  const options = useMemo(() => {
    const next = []
    if (item?.messy) {
      next.push({ id: null, name: 'Messy Notes', icon: '📝' })
    }
    next.push(...folders.map((folder) => ({ id: folder.id, name: folder.name, icon: folder.icon || '📁' })))
    return next
  }, [folders, item?.messy])

  const filtered = filter.trim()
    ? options.filter((option) => option.name.toLowerCase().includes(filter.toLowerCase()))
    : options

  if (!item) return null

  const handleSelect = (option) => {
    if (option.id === null) {
      moveItemToFolder(activeItemId, null)
      updateItem(activeItemId, { messy: true }, { logHistory: true })
      toast('Moved to Messy Notes')
    } else {
      moveItemToFolder(activeItemId, option.id)
      toast(`Moved to ${option.name}`)
    }
    onClose()
  }

  return (
    <div className="command-backdrop" onClick={onClose}>
      <div className="command-dialog move-picker" onClick={(event) => event.stopPropagation()}>
        <input
          autoFocus
          className="move-picker-input"
          type="text"
          placeholder="Move to folder..."
          value={filter}
          onChange={(event) => {
            setFilter(event.target.value)
            setSelectedIndex(0)
          }}
          onKeyDown={(event) => {
            if (event.key === 'ArrowDown') {
              if (filtered.length === 0) return
              event.preventDefault()
              setSelectedIndex((index) => (index + 1) % filtered.length)
            } else if (event.key === 'ArrowUp') {
              if (filtered.length === 0) return
              event.preventDefault()
              setSelectedIndex((index) => (index - 1 + filtered.length) % filtered.length)
            } else if (event.key === 'Enter') {
              event.preventDefault()
              if (filtered[selectedIndex]) handleSelect(filtered[selectedIndex])
            } else if (event.key === 'Escape') {
              event.preventDefault()
              onClose()
            }
          }}
        />
        <div className="move-picker-list">
          {filtered.length === 0 ? (
            <div className="move-picker-empty">No folders match</div>
          ) : (
            filtered.map((option, index) => (
              <button
                key={option.id || 'messy'}
                className={`move-picker-item${index === selectedIndex ? ' selected' : ''}${item.folderId === option.id ? ' current' : ''}`}
                onClick={() => handleSelect(option)}
                onMouseEnter={() => setSelectedIndex(index)}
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
