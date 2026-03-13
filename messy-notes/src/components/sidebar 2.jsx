import { useEffect, useRef, useState } from 'react'
import {
  Archive,
  Check,
  ChevronRight,
  Hash,
  Inbox,
  LayoutList,
  Plus,
  Settings,
  Star,
  StickyNote,
  X,
} from 'lucide-react'
import useStore from '../store'
import {
  buildFolderTree,
  getAllTags,
  getFolderContentCount,
  getMessyItems,
  getTodayFocusItems,
  getUnorganizedItems,
  getWorkspaceFolders,
  getWorkspaceItems,
} from '../lib/app-helpers'
import { SidebarItem } from './shared-ui'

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
  const updateItem = useStore((s) => s.updateItem)
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)

  const [addingFolder, setAddingFolder] = useState(false)
  const [addingChildOf, setAddingChildOf] = useState(null)
  const [newFolderName, setNewFolderName] = useState('')
  const [collapsedFolders, setCollapsedFolders] = useState(new Set())
  const [archiveOpen, setArchiveOpen] = useState(false)
  const newFolderInputRef = useRef(null)

  const toggleFolderCollapse = (folderId) => {
    setCollapsedFolders((prev) => {
      const next = new Set(prev)
      if (next.has(folderId)) next.delete(folderId)
      else next.add(folderId)
      return next
    })
  }

  useEffect(() => {
    if ((addingFolder || addingChildOf) && newFolderInputRef.current) {
      newFolderInputRef.current.focus()
    }
  }, [addingChildOf, addingFolder])

  const handleAddFolder = (parentId = null) => {
    if (!newFolderName.trim()) return

    const workspace = activeWorkspace === 'all' ? 'personal' : activeWorkspace
    const id = addFolder(newFolderName.trim(), parentId, workspace)
    setNewFolderName('')
    setAddingFolder(false)
    setAddingChildOf(null)
    setActiveFolder(id)
  }

  const cancelAddFolder = () => {
    setNewFolderName('')
    setAddingFolder(false)
    setAddingChildOf(null)
  }

  const wsItems = getWorkspaceItems(items, aiFolders, activeWorkspace)
  const messyItems = getMessyItems(items, aiFolders, activeWorkspace)
  const unorganizedItems = getUnorganizedItems(items, aiFolders, activeWorkspace)
  const focusItems = getTodayFocusItems(wsItems)
  const allCount = wsItems.filter((i) => !i.parentItemId).length
  const allTags = getAllTags(wsItems)
  const wsFolders = getWorkspaceFolders(aiFolders, activeWorkspace)
  const { rootFolders, childMap } = buildFolderTree(wsFolders)
  const archivedItems = items.filter((item) => item.archived)

  const renderFolderItem = (folder, depth = 0) => {
    const children = childMap.get(folder.id) || []
    const hasChildren = children.length > 0
    const isCollapsed = collapsedFolders.has(folder.id)
    const count = showSidebarCounts ? getFolderContentCount(folder.id, items) : undefined

    return (
      <div key={folder.id}>
        <SidebarItem
          icon={<span className="sidebar-folder-icon">{folder.icon || '📁'}</span>}
          label={folder.name}
          count={count}
          active={activeView === 'folder' && activeFolderId === folder.id}
          onClick={() => setActiveFolder(folder.id)}
          onContextMenu={(e) => {
            e.preventDefault()
            setAddingChildOf(addingChildOf === folder.id ? null : folder.id)
          }}
          depth={depth}
          folderId={folder.id}
          expandable={hasChildren}
          expanded={hasChildren && !isCollapsed}
          onToggleExpand={(e) => {
            e.stopPropagation()
            toggleFolderCollapse(folder.id)
          }}
          trailing={!folder.manual ? <span className="ai-dot" /> : null}
        />

        {addingChildOf === folder.id && (
          <div className="sidebar-inline-input" style={{ paddingLeft: (depth + 1) * 16 + 8 }}>
            <input
              ref={newFolderInputRef}
              type="text"
              value={newFolderName}
              onChange={(e) => setNewFolderName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') handleAddFolder(folder.id)
                if (e.key === 'Escape') cancelAddFolder()
              }}
              placeholder="New sub-folder..."
            />
            <button className="icon-btn" onClick={() => handleAddFolder(folder.id)} style={{ width: 20, height: 20 }}>
              <Check style={{ width: 12, height: 12 }} />
            </button>
            <button className="icon-btn" onClick={cancelAddFolder} style={{ width: 20, height: 20 }}>
              <X style={{ width: 12, height: 12 }} />
            </button>
          </div>
        )}

        {hasChildren && !isCollapsed && children.map((child) => renderFolderItem(child, depth + 1))}
      </div>
    )
  }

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
            label="Messy Notes"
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

          {rootFolders.map((folder) => renderFolderItem(folder, 0))}

          {addingFolder && (
            <div className="sidebar-inline-input">
              <input
                ref={newFolderInputRef}
                type="text"
                value={newFolderName}
                onChange={(e) => setNewFolderName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleAddFolder(null)
                  if (e.key === 'Escape') cancelAddFolder()
                }}
                placeholder="New folder..."
              />
              <button className="icon-btn" onClick={() => handleAddFolder(null)} style={{ width: 20, height: 20 }}>
                <Check style={{ width: 12, height: 12 }} />
              </button>
              <button className="icon-btn" onClick={cancelAddFolder} style={{ width: 20, height: 20 }}>
                <X style={{ width: 12, height: 12 }} />
              </button>
            </div>
          )}

          <button
            className="sidebar-item sidebar-add-folder"
            onClick={() => setAddingFolder(!addingFolder)}
            title="Add folder"
          >
            <Plus className="icon" style={{ width: 14, height: 14, opacity: 0.4 }} />
            <span className="label" style={{ opacity: 0.4 }}>New folder</span>
          </button>

          {allTags.map((tag) => (
            <SidebarItem
              key={tag}
              icon={<Hash className="icon" />}
              label={tag}
              count={showSidebarCounts
                ? wsItems.filter((item) => (item.tags || []).includes(tag)).length
                : undefined}
              active={activeView === 'tags' && useStore.getState().activeTag === tag}
              onClick={() => {
                useStore.setState({ activeTag: tag })
                setActiveView('tags')
              }}
            />
          ))}

          <SidebarItem
            icon={<Archive className="icon" />}
            label="Archive"
            count={showSidebarCounts && archivedItems.length > 0 ? archivedItems.length : undefined}
            active={activeView === 'archive'}
            onClick={() => setArchiveOpen(!archiveOpen)}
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
    </div>
  )
}
