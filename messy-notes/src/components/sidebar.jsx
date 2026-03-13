import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Archive,
  Check,
  Hash,
  Inbox,
  LayoutList,
  Pencil,
  Plus,
  Settings,
  Sparkles,
  Star,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import useStore from '../store'
import {
  FOLDER_SECTIONS,
  INBOX_LABEL,
  getAllTags,
  getFolderContentCount,
  getFolderParaType,
  getMessyItems,
  getTodayFocusItems,
  getUnorganizedItems,
  groupRootFoldersBySection,
  getWorkspaceFolders,
  getWorkspaceItems,
} from '../lib/app-helpers'
import { SidebarItem } from './shared-ui'

const FOLDER_ICONS = ['📁', '🗂️', '📦', '🧠', '💼', '🎯', '💡', '📝', '🛠️', '📚']

export function Sidebar() {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeView = useStore((s) => s.activeView)
  const activeFolderId = useStore((s) => s.activeFolderId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const showSidebarCounts = useStore((s) => s.showSidebarCounts)
  const setActiveView = useStore((s) => s.setActiveView)
  const setActiveFolder = useStore((s) => s.setActiveFolder)
  const createItem = useStore((s) => s.createItem)
  const addFolder = useStore((s) => s.addFolder)
  const renameFolder = useStore((s) => s.renameFolder)
  const updateFolder = useStore((s) => s.updateFolder)
  const deleteFolder = useStore((s) => s.deleteFolder)
  const updateItem = useStore((s) => s.updateItem)
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)
  const moveFolderRelative = useStore((s) => s.moveFolderRelative)
  const setActiveTag = useStore((s) => s.setActiveTag)
  const moveFolderToSection = useStore((s) => s.moveFolderToSection)

  const [addingSection, setAddingSection] = useState(null)
  const [addingChildOf, setAddingChildOf] = useState(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState(new Set())
  const [archiveOpen, setArchiveOpen] = useState(false)
  const [editingFolderId, setEditingFolderId] = useState(null)
  const [editingFolderName, setEditingFolderName] = useState('')
  const [folderMenu, setFolderMenu] = useState(null)

  const newFolderInputRef = useRef(null)
  const menuRef = useRef(null)

  const wsItems = useMemo(() => getWorkspaceItems(items, aiFolders, activeWorkspace), [activeWorkspace, aiFolders, items])
  const messyItems = useMemo(() => getMessyItems(items, aiFolders, activeWorkspace), [activeWorkspace, aiFolders, items])
  const unorganizedItems = useMemo(() => getUnorganizedItems(items, aiFolders, activeWorkspace), [activeWorkspace, aiFolders, items])
  const focusItems = useMemo(() => getTodayFocusItems(wsItems), [wsItems])
  const allCount = wsItems.filter((item) => !item.parentItemId).length
  const allTags = useMemo(() => getAllTags(wsItems), [wsItems])
  const wsFolders = useMemo(() => getWorkspaceFolders(aiFolders, activeWorkspace), [activeWorkspace, aiFolders])
  const { rootFoldersBySection, childMap } = useMemo(() => groupRootFoldersBySection(wsFolders), [wsFolders])
  const archivedItems = items.filter((item) => item.archived)

  useEffect(() => {
    if ((addingSection || addingChildOf || editingFolderId) && newFolderInputRef.current) {
      newFolderInputRef.current.focus()
      newFolderInputRef.current.select?.()
    }
  }, [addingChildOf, addingSection, editingFolderId])

  useEffect(() => {
    if (!folderMenu) return undefined

    const handleClick = (event) => {
      if (menuRef.current?.contains(event.target)) return
      setFolderMenu(null)
    }

    window.addEventListener('mousedown', handleClick)
    return () => window.removeEventListener('mousedown', handleClick)
  }, [folderMenu])

  const handleAddFolder = (parentId = null, paraType = 'project') => {
    if (!newFolderName.trim()) return

    const parentFolder = parentId ? aiFolders.find((folder) => folder.id === parentId) : null
    const workspace = parentFolder?.workspace || (activeWorkspace === 'all' ? 'personal' : activeWorkspace)
    const nextParaType = parentFolder ? getFolderParaType(parentFolder) : paraType
    const id = addFolder(newFolderName.trim(), parentId, workspace, null, nextParaType)
    setNewFolderName('')
    setAddingSection(null)
    setAddingChildOf(null)
    setActiveFolder(id)
    toast('Folder created')
  }

  const cancelFolderInput = () => {
    setNewFolderName('')
    setAddingSection(null)
    setAddingChildOf(null)
  }

  const saveFolderRename = () => {
    if (!editingFolderId || !editingFolderName.trim()) {
      setEditingFolderId(null)
      setEditingFolderName('')
      return
    }
    renameFolder(editingFolderId, editingFolderName.trim())
    toast('Folder renamed')
    setEditingFolderId(null)
    setEditingFolderName('')
  }

  const renderFolderInput = (value, onChange, onSave, onCancel, placeholder, depth = 0) => (
    <div className="sidebar-inline-input" style={{ paddingLeft: depth > 0 ? depth * 16 + 8 : undefined }}>
      <input
        ref={newFolderInputRef}
        type="text"
        value={value}
        onChange={onChange}
        onKeyDown={(event) => {
          if (event.key === 'Enter') onSave()
          if (event.key === 'Escape') onCancel()
        }}
        placeholder={placeholder}
      />
      <button className="icon-btn" onClick={onSave} style={{ width: 20, height: 20 }}>
        <Check style={{ width: 12, height: 12 }} />
      </button>
      <button className="icon-btn" onClick={onCancel} style={{ width: 20, height: 20 }}>
        <X style={{ width: 12, height: 12 }} />
      </button>
    </div>
  )

  const renderFolderItem = (folder, depth = 0) => {
    const children = childMap.get(folder.id) || []
    const hasChildren = children.length > 0
    const isCollapsed = collapsedFolders.has(folder.id)
    const count = showSidebarCounts ? getFolderContentCount(folder.id, items) : undefined
    const isEditing = editingFolderId === folder.id

    return (
      <div key={folder.id}>
        {isEditing ? (
          renderFolderInput(
            editingFolderName,
            (event) => setEditingFolderName(event.target.value),
            saveFolderRename,
            () => {
              setEditingFolderId(null)
              setEditingFolderName('')
            },
            'Rename folder...',
            depth + 1
          )
        ) : (
          <SidebarItem
            icon={<span className="sidebar-folder-icon">{folder.icon || '📁'}</span>}
            label={folder.name}
            count={count}
            active={activeView === 'folder' && activeFolderId === folder.id}
            onClick={() => setActiveFolder(folder.id)}
            onContextMenu={(event) => {
              event.preventDefault()
              setFolderMenu({
                folderId: folder.id,
                x: event.clientX,
                y: event.clientY,
              })
            }}
            depth={depth}
            folderId={folder.id}
            expandable={hasChildren}
            expanded={hasChildren && !isCollapsed}
            onToggleExpand={() => {
              setCollapsedFolders((current) => {
                const next = new Set(current)
                if (next.has(folder.id)) next.delete(folder.id)
                else next.add(folder.id)
                return next
              })
            }}
            trailing={!folder.manual ? <Sparkles className="icon" style={{ width: 11, height: 11, color: 'var(--accent)' }} /> : null}
            onFolderDropPosition={(draggedFolderId, targetId, position) => {
              moveFolderRelative(draggedFolderId, targetId, position)
            }}
          />
        )}

        {addingChildOf === folder.id && renderFolderInput(
          newFolderName,
          (event) => setNewFolderName(event.target.value),
          () => handleAddFolder(folder.id),
          cancelFolderInput,
          'New sub-folder...',
          depth + 1
        )}

        {hasChildren && !isCollapsed && children.map((child) => renderFolderItem(child, depth + 1))}
      </div>
    )
  }

  const menuFolder = folderMenu ? aiFolders.find((folder) => folder.id === folderMenu.folderId) : null

  return (
    <div className="sidebar">
      <div className="sidebar-top">
        <span className="sidebar-logo">Canvas</span>
        <button className="icon-btn" onClick={() => createItem()} title="New item">
          <Plus className="icon" />
        </button>
      </div>

      <div className="sidebar-scroll">
        <div className="sidebar-section">
          <SidebarItem
            icon={<StickyNote className="icon" />}
            label={INBOX_LABEL}
            count={showSidebarCounts ? messyItems.length : undefined}
            active={activeView === 'notes'}
            onClick={() => setActiveView('notes')}
            onItemDrop={(itemId) => {
              moveItemToFolder(itemId, null)
              updateItem(itemId, { messy: true })
            }}
          />
          <SidebarItem
            icon={<LayoutList className="icon" />}
            label="All"
            count={showSidebarCounts ? allCount : undefined}
            active={activeView === 'all'}
            onClick={() => setActiveView('all')}
          />
          <SidebarItem
            icon={<Star className="icon" />}
            label="Today's Focus"
            count={showSidebarCounts ? focusItems.length : undefined}
            active={activeView === 'today'}
            onClick={() => setActiveView('today')}
          />
          <SidebarItem
            icon={<Inbox className="icon" />}
            label="Unorganized"
            count={showSidebarCounts ? unorganizedItems.length : undefined}
            active={activeView === 'unorganized'}
            onClick={() => setActiveView('unorganized')}
          />

          {FOLDER_SECTIONS.map((section) => (
            <div key={section.id} className="sidebar-section">
              <div className="sidebar-section-header">
                <div className="sidebar-section-label">{section.label}</div>
                <button
                  className="icon-btn sidebar-section-add"
                  onClick={() => {
                    setNewFolderName('')
                    setAddingChildOf(null)
                    setAddingSection((current) => current === section.id ? null : section.id)
                  }}
                  title={`Add ${section.label.toLowerCase()} folder`}
                >
                  <Plus className="icon" style={{ width: 12, height: 12 }} />
                </button>
              </div>

              {(rootFoldersBySection.get(section.id) || []).map((folder) => renderFolderItem(folder, 0))}

              {addingSection === section.id && renderFolderInput(
                newFolderName,
                (event) => setNewFolderName(event.target.value),
                () => handleAddFolder(null, section.id),
                cancelFolderInput,
                'New folder...'
              )}
            </div>
          ))}

          {allTags.length > 0 && (
            <div className="sidebar-section">
              <div className="sidebar-section-label">Tags</div>
              {allTags.map((tag) => (
                <SidebarItem
                  key={tag}
                  icon={<Hash className="icon" />}
                  label={tag}
                  count={showSidebarCounts ? wsItems.filter((item) => (item.tags || []).includes(tag)).length : undefined}
                  active={activeView === 'tags' && useStore.getState().activeTag === tag}
                  onClick={() => {
                    setActiveTag(tag)
                    setActiveView('tags')
                  }}
                />
              ))}
            </div>
          )}

          <SidebarItem
            icon={<Archive className="icon" />}
            label="Archived Items"
            count={showSidebarCounts && archivedItems.length > 0 ? archivedItems.length : undefined}
            active={archiveOpen}
            onClick={() => setArchiveOpen((current) => !current)}
          />
          {archiveOpen && archivedItems.map((item) => (
            <SidebarItem
              key={item.id}
              label={item.title || 'Untitled'}
              onClick={() => {
                useStore.getState().setActiveItem(item.id)
                setActiveView('notes')
              }}
              style={{ paddingLeft: 36 }}
            />
          ))}
        </div>
      </div>

      <div className="sidebar-footer">
        <SidebarItem
          icon={<Settings className="icon" />}
          label="Settings"
          active={activeView === 'settings'}
          onClick={() => setActiveView('settings')}
        />
      </div>

      {folderMenu && menuFolder && (
        <div
          ref={menuRef}
          className="context-menu"
          style={{ position: 'fixed', top: folderMenu.y, left: folderMenu.x, zIndex: 250 }}
        >
          <button
            className="context-menu-item"
            onClick={() => {
              setEditingFolderId(menuFolder.id)
              setEditingFolderName(menuFolder.name)
              setFolderMenu(null)
            }}
          >
            <Pencil style={{ width: 14, height: 14 }} />
            Rename
          </button>
          <button
            className="context-menu-item"
            onClick={() => {
              setAddingChildOf(menuFolder.id)
              setNewFolderName('')
              setAddingSection(null)
              setFolderMenu(null)
            }}
          >
            <Plus style={{ width: 14, height: 14 }} />
            New sub-folder
          </button>
          {FOLDER_SECTIONS.map((section) => {
            const isCurrentRootSection = !menuFolder.parentId && getFolderParaType(menuFolder) === section.id

            return (
              <button
                key={section.id}
                className="context-menu-item"
                onClick={() => {
                  moveFolderToSection(menuFolder.id, section.id)
                  setFolderMenu(null)
                  toast(`Moved to ${section.label}`)
                }}
              >
                {isCurrentRootSection ? (
                  <Check style={{ width: 14, height: 14 }} />
                ) : (
                  <span style={{ width: 14, height: 14, flexShrink: 0 }} />
                )}
                Move to {section.label} root
              </button>
            )
          })}
          <button
            className="context-menu-item"
            onClick={() => {
              updateFolder(menuFolder.id, { manual: !menuFolder.manual })
              setFolderMenu(null)
              toast(menuFolder.manual ? 'Marked as AI folder' : 'Marked as manual folder')
            }}
          >
            {menuFolder.manual ? (
              <Sparkles style={{ width: 14, height: 14 }} />
            ) : (
              <Pencil style={{ width: 14, height: 14 }} />
            )}
            {menuFolder.manual ? 'Mark as AI folder' : 'Mark as manual folder'}
          </button>

          <div className="context-menu-icons">
            {FOLDER_ICONS.map((icon) => (
              <button
                key={icon}
                className={`context-menu-icon${menuFolder.icon === icon ? ' active' : ''}`}
                onClick={() => {
                  updateFolder(menuFolder.id, { icon })
                  setFolderMenu(null)
                  toast('Folder icon updated')
                }}
              >
                {icon}
              </button>
            ))}
          </div>

          <button
            className="context-menu-item danger"
            onClick={() => {
              deleteFolder(menuFolder.id)
              setFolderMenu(null)
              toast('Folder deleted')
            }}
          >
            <Trash2 style={{ width: 14, height: 14 }} />
            Delete
          </button>
        </div>
      )}
    </div>
  )
}
