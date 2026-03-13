import { useCallback, useEffect, useMemo, useState } from 'react'
import { Archive, FileText, FolderOpen, Hash, Inbox, ListChecks, Plus, Search, Sparkles, Star } from 'lucide-react'
import { toast } from 'sonner'
import useStore from '../store'
import {
  FOLDER_SECTIONS,
  INBOX_LABEL,
  getChildItems,
  getFolderItems,
  getFolderParaType,
  getMessyItems,
  getOrganizedItems,
  getTodayFocusItems,
  getUnorganizedItems,
  getWorkspaceFolders,
  getWorkspaceItems,
  sortItems,
  stripHtml,
} from '../lib/app-helpers'
import { ListSortControl, PaneListItem, QuickAdd, ViewToggle } from './shared-ui'

function RecursiveChildren({ parentId, items, activeItemId, expandedItems, toggleExpand, setActiveItem, toggleItemDone, extraProps }) {
  const children = getChildItems(items, parentId)
  if (children.length === 0) return null

  return children.map((child) => {
    const grandchildren = getChildItems(items, child.id)
    const hasGrandchildren = grandchildren.length > 0
    const isExpanded = expandedItems.has(child.id)

    return (
      <PaneListItem
        key={child.id}
        itemId={child.id}
        active={activeItemId === child.id}
        title={child.title || 'Untitled'}
        onClick={() => setActiveItem(child.id)}
        checkboxState={child.type === 'todo' ? child.status === 'done' : null}
        onToggleCheck={child.type === 'todo' ? () => toggleItemDone(child.id) : undefined}
        done={child.type === 'todo' && child.status === 'done'}
        dueDate={child.dueDate}
        expandable={hasGrandchildren}
        expanded={isExpanded}
        onToggleExpand={() => toggleExpand(child.id)}
        {...extraProps?.(child)}
      >
        <RecursiveChildren
          parentId={child.id}
          items={items}
          activeItemId={activeItemId}
          expandedItems={expandedItems}
          toggleExpand={toggleExpand}
          setActiveItem={setActiveItem}
          toggleItemDone={toggleItemDone}
          extraProps={extraProps}
        />
      </PaneListItem>
    )
  })
}

function useExpandableTree() {
  const [expandedItems, setExpandedItems] = useState(new Set())

  const toggleExpand = useCallback((id) => {
    setExpandedItems((current) => {
      const next = new Set(current)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }, [])

  return { expandedItems, setExpandedItems, toggleExpand }
}

function renderListItem(item, activeItemId, setActiveItem, toggleItemDone, archiveItem, expandedItems, toggleExpand, items, extraProps) {
  const children = getChildItems(items, item.id)
  const hasChildren = children.length > 0
  const isExpanded = expandedItems.has(item.id)

  return (
    <PaneListItem
      key={item.id}
      itemId={item.id}
      active={activeItemId === item.id}
      title={item.title || 'Untitled'}
      onClick={() => setActiveItem(item.id)}
      checkboxState={item.type === 'todo' ? item.status === 'done' : null}
      onToggleCheck={item.type === 'todo' ? () => toggleItemDone(item.id) : undefined}
      done={item.type === 'todo' && item.status === 'done'}
      dueDate={item.dueDate}
      expandable={hasChildren}
      expanded={isExpanded}
      onToggleExpand={() => toggleExpand(item.id)}
      {...extraProps?.(item)}
      trailing={(
        <button
          className="icon-btn note-item-delete"
          onClick={(event) => {
            event.stopPropagation()
            archiveItem(item.id)
            toast('Item archived')
          }}
          title="Archive"
          style={{ width: 22, height: 22, flexShrink: 0 }}
        >
          <Archive style={{ width: 12, height: 12 }} />
        </button>
      )}
    >
      <RecursiveChildren
        parentId={item.id}
        items={items}
        activeItemId={activeItemId}
        expandedItems={expandedItems}
        toggleExpand={toggleExpand}
        setActiveItem={setActiveItem}
        toggleItemDone={toggleItemDone}
        extraProps={extraProps}
      />
    </PaneListItem>
  )
}

export function NoteList({ scope = 'messy' }) {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeItemId = useStore((s) => s.activeItemId)
  const searchQuery = useStore((s) => s.searchQuery)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const listViewMode = useStore((s) => s.listViewMode)
  const listSortBy = useStore((s) => s.listSortBy)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const createItem = useStore((s) => s.createItem)
  const archiveItem = useStore((s) => s.archiveItem)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const createSubItem = useStore((s) => s.createSubItem)
  const { expandedItems, setExpandedItems, toggleExpand } = useExpandableTree()

  const showToggle = scope === 'all'

  const handleListKeyDown = useCallback((event) => {
    if (event.key === 'Enter' && event.shiftKey && activeItemId) {
      const tag = event.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || event.target.isContentEditable) return
      event.preventDefault()
      const newId = createSubItem(activeItemId)
      if (newId) {
        setExpandedItems((current) => new Set(current).add(activeItemId))
      }
    }
  }, [activeItemId, createSubItem, setExpandedItems])

  useEffect(() => {
    window.addEventListener('keydown', handleListKeyDown)
    return () => window.removeEventListener('keydown', handleListKeyDown)
  }, [handleListKeyDown])

  const displayItems = useMemo(() => {
    const workspaceTopLevel = getWorkspaceItems(items, aiFolders, activeWorkspace).filter((item) => !item.parentItemId)
    const source = scope === 'all'
      ? (() => {
          if (listViewMode === 'organized') return getOrganizedItems(items, aiFolders, activeWorkspace).filter((item) => !item.parentItemId)
          if (listViewMode === 'messy') return getMessyItems(items, aiFolders, activeWorkspace)
          return workspaceTopLevel
        })()
      : getMessyItems(items, aiFolders, activeWorkspace)

    const filtered = !searchQuery.trim()
      ? source
      : source.filter((item) =>
          item.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
          stripHtml(item.body).toLowerCase().includes(searchQuery.toLowerCase())
        )

    return sortItems(filtered, listSortBy)
  }, [activeWorkspace, aiFolders, items, listSortBy, listViewMode, scope, searchQuery])

  if (showToggle && listViewMode === 'organized') {
    return <OrganizedListView />
  }

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-toolbar">
          <div className="note-list-title">{scope === 'all' ? 'All' : INBOX_LABEL}</div>
          <div className="note-list-toolbar-actions">
            <ListSortControl />
            <button className="icon-btn" onClick={() => createItem()} title="New item">
              <Plus className="icon" />
            </button>
          </div>
        </div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder={scope === 'all' ? 'Search...' : 'Search inbox...'}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
        {showToggle && <ViewToggle />}
      </div>

      <div className="note-list-scroll">
        <QuickAdd
          placeholder="+ New item"
          onAdd={(title, type) => {
            createItem({ title, type, folderId: null })
          }}
        />

        {displayItems.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <FileText className="icon" />
            <h3>{searchQuery ? 'No matches' : scope === 'all' ? 'No items yet' : 'No inbox items'}</h3>
            <p>{searchQuery ? 'Try a different search' : 'Press Cmd+N to create one'}</p>
          </div>
        ) : (
          displayItems.map((item) => renderListItem(
            item,
            activeItemId,
            setActiveItem,
            toggleItemDone,
            archiveItem,
            expandedItems,
            toggleExpand,
            items,
            (entry) => ({
              origin: entry.createdBy === 'ai' ? 'ai' : entry.messy ? 'messy' : null,
            })
          ))
        )}
      </div>
    </div>
  )
}

function OrganizedListView() {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeItemId = useStore((s) => s.activeItemId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const listSortBy = useStore((s) => s.listSortBy)
  const setActiveFolder = useStore((s) => s.setActiveFolder)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const archiveItem = useStore((s) => s.archiveItem)
  const wsFolders = getWorkspaceFolders(aiFolders, activeWorkspace)
  const wsItems = getOrganizedItems(items, aiFolders, activeWorkspace)
  const { expandedItems, toggleExpand } = useExpandableTree()
  const foldersBySection = useMemo(() => {
    const next = new Map(FOLDER_SECTIONS.map((section) => [section.id, []]))
    wsFolders.forEach((folder) => {
      next.get(getFolderParaType(folder)).push(folder)
    })
    return next
  }, [wsFolders])

  if (wsItems.filter((item) => item.folderId).length === 0) {
    return (
      <div className="empty-state" style={{ padding: '40px 20px' }}>
        <Sparkles className="icon" />
        <h3>Nothing organized yet</h3>
        <p>Write some notes and AI will organize them</p>
      </div>
    )
  }

  return (
    <div className="organized-list-view">
      {FOLDER_SECTIONS.map((section) => {
        const visibleFolders = (foldersBySection.get(section.id) || []).filter((folder) =>
          wsItems.some((item) => item.folderId === folder.id && !item.parentItemId)
        )
        if (visibleFolders.length === 0) return null

        return (
          <div key={section.id}>
            <div className="folder-section-label" style={{ padding: '12px 8px 4px' }}>
              {section.label}
            </div>
            {visibleFolders.map((folder) => {
              const folderItems = sortItems(
                wsItems.filter((item) => item.folderId === folder.id && !item.parentItemId),
                listSortBy
              )

              return (
                <div key={folder.id} className="folder-note-section">
                  <button className="organized-group-header" onClick={() => setActiveFolder(folder.id)}>
                    <span className="ai-dot" />
                    <span>{folder.name}</span>
                    <span className="count">{folderItems.length}</span>
                    <FolderOpen style={{ width: 12, height: 12, marginLeft: 'auto', color: 'var(--text-tertiary)' }} />
                  </button>
                  {folderItems.map((item) => renderListItem(
                    item,
                    activeItemId,
                    setActiveItem,
                    toggleItemDone,
                    archiveItem,
                    expandedItems,
                    toggleExpand,
                    items
                  ))}
                </div>
              )
            })}
          </div>
        )
      })}
    </div>
  )
}

export function FolderView() {
  const activeFolderId = useStore((s) => s.activeFolderId)
  const aiFolders = useStore((s) => s.aiFolders)
  const items = useStore((s) => s.items)
  const activeView = useStore((s) => s.activeView)
  const activeItemId = useStore((s) => s.activeItemId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const searchQuery = useStore((s) => s.searchQuery)
  const listSortBy = useStore((s) => s.listSortBy)
  const listViewMode = useStore((s) => s.listViewMode)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const createItem = useStore((s) => s.createItem)
  const archiveItem = useStore((s) => s.archiveItem)
  const { expandedItems, toggleExpand } = useExpandableTree()

  const folder = getWorkspaceFolders(aiFolders, activeWorkspace).find((entry) => entry.id === activeFolderId)

  const folderItems = useMemo(() => {
    let list = getFolderItems(items, activeFolderId)

    if (listViewMode === 'organized') list = list.filter((item) => !item.messy)
    else if (listViewMode === 'messy') list = list.filter((item) => item.messy)

    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      list = list.filter((item) =>
        item.title.toLowerCase().includes(query) ||
        stripHtml(item.body).toLowerCase().includes(query) ||
        item.tags?.some((tag) => tag.toLowerCase().includes(query))
      )
    }

    return sortItems(list, listSortBy)
  }, [activeFolderId, items, listSortBy, listViewMode, searchQuery])

  useEffect(() => {
    if (activeView !== 'folder') return
    if (folderItems.some((item) => item.id === activeItemId)) return
    if (folderItems[0]) setActiveItem(folderItems[0].id)
  }, [activeItemId, activeView, folderItems, setActiveItem])

  if (!folder) {
    return (
      <div className="note-list">
        <div className="empty-state">
          <FolderOpen className="icon" />
          <h3>Folder not found</h3>
        </div>
      </div>
    )
  }

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-toolbar">
          <div className="note-list-title">{folder.name}</div>
          <div className="note-list-toolbar-actions">
            <ListSortControl />
          </div>
        </div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
        <ViewToggle />
      </div>

      <div className="note-list-scroll">
        <QuickAdd
          placeholder="+ New item"
          onAdd={(title, type) => {
            createItem({ title, type, folderId: activeFolderId })
          }}
        />

        {folderItems.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <Sparkles className="icon" />
            <h3>{searchQuery ? 'No matches' : 'Nothing in this folder yet'}</h3>
            <p>{searchQuery ? 'Try a different search' : 'Type above to add items'}</p>
          </div>
        ) : (
          folderItems.map((item) => renderListItem(
            item,
            activeItemId,
            setActiveItem,
            toggleItemDone,
            archiveItem,
            expandedItems,
            toggleExpand,
            items,
            (entry) => ({
              origin: entry.createdBy === 'ai' ? 'ai' : entry.messy ? 'messy' : null,
            })
          ))
        )}
      </div>
    </div>
  )
}

export function UnorganizedView() {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeItemId = useStore((s) => s.activeItemId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const searchQuery = useStore((s) => s.searchQuery)
  const listSortBy = useStore((s) => s.listSortBy)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const archiveItem = useStore((s) => s.archiveItem)
  const { expandedItems, toggleExpand } = useExpandableTree()

  const allItems = getUnorganizedItems(items, aiFolders, activeWorkspace)
  const displayItems = useMemo(() => {
    const filtered = !searchQuery.trim()
      ? allItems
      : allItems.filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase()))
    return sortItems(filtered, listSortBy)
  }, [allItems, listSortBy, searchQuery])

  useEffect(() => {
    if (displayItems.length === 0) return
    if (!displayItems.some((item) => item.id === activeItemId)) {
      setActiveItem(displayItems[0].id)
    }
  }, [activeItemId, displayItems, setActiveItem])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-toolbar">
          <div className="note-list-title">Unorganized</div>
          <div className="note-list-toolbar-actions">
            <ListSortControl options={['date', 'priority', 'alphabetical', 'manual']} />
          </div>
        </div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
      </div>

      <div className="note-list-scroll">
        {displayItems.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <Inbox className="icon" />
            <h3>{searchQuery ? 'No matches' : 'Nothing waiting'}</h3>
            <p>{searchQuery ? 'Try a different search' : 'Items the app can\'t place will land here'}</p>
          </div>
        ) : (
          displayItems.map((item) => renderListItem(
            item,
            activeItemId,
            setActiveItem,
            toggleItemDone,
            archiveItem,
            expandedItems,
            toggleExpand,
            items
          ))
        )}
      </div>
    </div>
  )
}

export function AllTodosView() {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeItemId = useStore((s) => s.activeItemId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const searchQuery = useStore((s) => s.searchQuery)
  const listSortBy = useStore((s) => s.listSortBy)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const archiveItem = useStore((s) => s.archiveItem)
  const { expandedItems, toggleExpand } = useExpandableTree()

  const allTodos = getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => item.type === 'todo' && !item.parentItemId)

  const todos = useMemo(() => {
    const filtered = !searchQuery.trim()
      ? allTodos
      : allTodos.filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase()))
    return sortItems(filtered, listSortBy)
  }, [allTodos, listSortBy, searchQuery])

  const openTodos = todos.filter((item) => item.status !== 'done')
  const doneTodos = todos.filter((item) => item.status === 'done')

  useEffect(() => {
    if (todos.length === 0) return
    if (!todos.some((item) => item.id === activeItemId)) {
      setActiveItem(todos[0].id)
    }
  }, [activeItemId, setActiveItem, todos])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-toolbar">
          <div className="note-list-title">All Todos</div>
          <div className="note-list-toolbar-actions">
            <ListSortControl options={['dueDate', 'priority', 'status', 'alphabetical', 'manual', 'date']} />
          </div>
        </div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search todos..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
      </div>

      <div className="note-list-scroll">
        {todos.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <ListChecks className="icon" />
            <h3>{searchQuery ? 'No matches' : 'No todos yet'}</h3>
            <p>{searchQuery ? 'Try a different search' : 'AI will extract todos from your notes'}</p>
          </div>
        ) : (
          <>
            {openTodos.map((item) => renderListItem(
              item,
              activeItemId,
              setActiveItem,
              toggleItemDone,
              archiveItem,
              expandedItems,
              toggleExpand,
              items
            ))}
            {doneTodos.length > 0 && (
              <>
                <div className="folder-section-label" style={{ padding: '12px 8px 4px' }}>
                  Done
                </div>
                {doneTodos.map((item) => renderListItem(
                  item,
                  activeItemId,
                  setActiveItem,
                  toggleItemDone,
                  archiveItem,
                  expandedItems,
                  toggleExpand,
                  items
                ))}
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export function TodayFocus() {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeItemId = useStore((s) => s.activeItemId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const archiveItem = useStore((s) => s.archiveItem)
  const { expandedItems, toggleExpand } = useExpandableTree()
  const focusItems = getTodayFocusItems(getWorkspaceItems(items, aiFolders, activeWorkspace))

  useEffect(() => {
    if (focusItems.length === 0) return
    if (!focusItems.some((item) => item.id === activeItemId)) {
      setActiveItem(focusItems[0].id)
    }
  }, [activeItemId, focusItems, setActiveItem])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-title">Today's Focus</div>
      </div>

      <div className="note-list-scroll">
        {focusItems.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <Star className="icon" />
            <h3>Nothing urgent</h3>
            <p>Write some notes and AI will surface what matters</p>
          </div>
        ) : (
          focusItems.map((item) => renderListItem(
            item,
            activeItemId,
            setActiveItem,
            toggleItemDone,
            archiveItem,
            expandedItems,
            toggleExpand,
            items
          ))
        )}
      </div>
    </div>
  )
}

export function TagsView() {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeItemId = useStore((s) => s.activeItemId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const searchQuery = useStore((s) => s.searchQuery)
  const listSortBy = useStore((s) => s.listSortBy)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const archiveItem = useStore((s) => s.archiveItem)
  const activeTag = useStore((s) => s.activeTag)
  const { expandedItems, toggleExpand } = useExpandableTree()

  const wsItems = getWorkspaceItems(items, aiFolders, activeWorkspace)
  const taggedItems = useMemo(() => {
    const source = wsItems.filter((item) => (item.tags || []).includes(activeTag))
    const filtered = !searchQuery.trim()
      ? source
      : source.filter((item) => item.title.toLowerCase().includes(searchQuery.toLowerCase()))
    return sortItems(filtered, listSortBy)
  }, [activeTag, listSortBy, searchQuery, wsItems])

  useEffect(() => {
    if (taggedItems.length === 0) return
    if (!taggedItems.some((item) => item.id === activeItemId)) {
      setActiveItem(taggedItems[0].id)
    }
  }, [activeItemId, taggedItems, setActiveItem])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-toolbar">
          <div className="note-list-title">#{activeTag}</div>
          <div className="note-list-toolbar-actions">
            <ListSortControl options={['date', 'priority', 'alphabetical', 'manual']} />
          </div>
        </div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
          />
        </div>
      </div>

      <div className="note-list-scroll">
        {taggedItems.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <Hash className="icon" />
            <h3>{searchQuery ? 'No matches' : 'No items with this tag'}</h3>
          </div>
        ) : (
          taggedItems.map((item) => renderListItem(
            item,
            activeItemId,
            setActiveItem,
            toggleItemDone,
            archiveItem,
            expandedItems,
            toggleExpand,
            items
          ))
        )}
      </div>
    </div>
  )
}
