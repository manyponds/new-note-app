import { useCallback, useEffect, useMemo, useState } from 'react'
import { Archive, ChevronRight, FileText, FolderOpen, Hash, Inbox, ListChecks, Plus, Search, Sparkles, Star } from 'lucide-react'
import { toast } from 'sonner'
import useStore from '../store'
import {
  getAllTags,
  getChildItems,
  getFolderItems,
  getMessyItems,
  getOrganizedItems,
  getTodayFocusItems,
  getUnorganizedItems,
  getWorkspaceFolders,
  getWorkspaceItems,
  stripHtml,
} from '../lib/app-helpers'
import { PaneListItem, QuickAdd, ViewToggle } from './shared-ui'

/** Recursively render an item and all its descendants in the list pane */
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

export function NoteList({ scope = 'messy' }) {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeItemId = useStore((s) => s.activeItemId)
  const searchQuery = useStore((s) => s.searchQuery)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const listViewMode = useStore((s) => s.listViewMode)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const createItem = useStore((s) => s.createItem)
  const archiveItem = useStore((s) => s.archiveItem)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const createSubItem = useStore((s) => s.createSubItem)
  const showToggle = scope === 'all'
  const [expandedItems, setExpandedItems] = useState(new Set())

  // Shift+Enter creates a sub-item of the active item
  const handleListKeyDown = useCallback((e) => {
    if (e.key === 'Enter' && e.shiftKey && activeItemId) {
      // Don't trigger if user is typing in an input/editor
      const tag = e.target.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target.isContentEditable) return
      e.preventDefault()
      const newId = createSubItem(activeItemId)
      if (newId) {
        setExpandedItems((prev) => new Set(prev).add(activeItemId))
      }
    }
  }, [activeItemId, createSubItem])

  useEffect(() => {
    window.addEventListener('keydown', handleListKeyDown)
    return () => window.removeEventListener('keydown', handleListKeyDown)
  }, [handleListKeyDown])
  const toggleExpand = (id) => {
    setExpandedItems((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const displayItems = useMemo(() => {
    const base = scope === 'all'
      ? getWorkspaceItems(items, aiFolders, activeWorkspace).filter((item) => !item.parentItemId)
      : getMessyItems(items, aiFolders, activeWorkspace)

    if (!searchQuery.trim()) return base
    const query = searchQuery.toLowerCase()
    return base.filter(
      (item) =>
        item.title.toLowerCase().includes(query) ||
        stripHtml(item.body).toLowerCase().includes(query)
    )
  }, [activeWorkspace, aiFolders, items, scope, searchQuery])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="note-list-title">{scope === 'all' ? 'All' : 'Messy Notes'}</div>
          <button className="icon-btn" onClick={() => createItem()} title="New item">
            <Plus className="icon" />
          </button>
        </div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder={scope === 'all' ? 'Search...' : 'Search messy notes...'}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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

        {showToggle && listViewMode === 'organized' ? (
          <OrganizedListView />
        ) : displayItems.length === 0 ? (
          <div className="empty-state" style={{ padding: '40px 20px' }}>
            <FileText className="icon" />
            <h3>{searchQuery ? 'No matches' : scope === 'all' ? 'No items yet' : 'No messy notes'}</h3>
            <p>{searchQuery ? 'Try a different search' : 'Press Cmd+N to create one'}</p>
          </div>
        ) : (
          displayItems.map((item) => {
            const children = getChildItems(items, item.id)
            const hasChildren = children.length > 0
            const isExpanded = expandedItems.has(item.id)

            return (
              <PaneListItem
                key={item.id}
                itemId={item.id}
                active={item.id === activeItemId}
                title={item.title || 'Untitled'}
                onClick={() => setActiveItem(item.id)}
                checkboxState={item.type === 'todo' ? item.status === 'done' : null}
                onToggleCheck={item.type === 'todo' ? () => toggleItemDone(item.id) : undefined}
                done={item.type === 'todo' && item.status === 'done'}
                dueDate={item.dueDate}
                expandable={hasChildren}
                expanded={isExpanded}
                onToggleExpand={() => toggleExpand(item.id)}
                trailing={(
                  <button
                    className="icon-btn note-item-delete"
                    onClick={(e) => {
                      e.stopPropagation()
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
                />
              </PaneListItem>
            )
          })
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
  const setActiveFolder = useStore((s) => s.setActiveFolder)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const wsFolders = getWorkspaceFolders(aiFolders, activeWorkspace)
  const wsItems = getOrganizedItems(items, aiFolders, activeWorkspace)
  const [expandedItems, setExpandedItems] = useState(new Set())

  const toggleExpand = (id) => {
    setExpandedItems((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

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
    <>
      {wsFolders.map((folder) => {
        const folderItems = wsItems.filter((item) => item.folderId === folder.id && !item.parentItemId)
        if (folderItems.length === 0) return null

        return (
          <div key={folder.id} className="folder-note-section">
            <button className="organized-group-header" onClick={() => setActiveFolder(folder.id)}>
              <span className="ai-dot" />
              <span>{folder.name}</span>
              <span className="count">{folderItems.length}</span>
              <ChevronRight style={{ width: 12, height: 12, marginLeft: 'auto', color: 'var(--text-tertiary)' }} />
            </button>
            {folderItems.map((item) => {
              const children = getChildItems(items, item.id)
              const hasChildren = children.length > 0
              const isExpanded = expandedItems.has(item.id)

              return (
                <PaneListItem
                  key={item.id}
                  itemId={item.id}
                  active={activeItemId === item.id}
                  title={item.title}
                  onClick={() => setActiveItem(item.id)}
                  checkboxState={item.type === 'todo' ? item.status === 'done' : null}
                  onToggleCheck={item.type === 'todo' ? () => toggleItemDone(item.id) : undefined}
                  done={item.type === 'todo' && item.status === 'done'}
                  dueDate={item.dueDate}
                  expandable={hasChildren}
                  expanded={isExpanded}
                  onToggleExpand={() => toggleExpand(item.id)}
                >
                  <RecursiveChildren
                    parentId={item.id}
                    items={items}
                    activeItemId={activeItemId}
                    expandedItems={expandedItems}
                    toggleExpand={toggleExpand}
                    setActiveItem={setActiveItem}
                    toggleItemDone={toggleItemDone}
                  />
                </PaneListItem>
              )
            })}
          </div>
        )
      })}
    </>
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
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const createItem = useStore((s) => s.createItem)
  const archiveItem = useStore((s) => s.archiveItem)

  const [expandedItems, setExpandedItems] = useState(new Set())
  const toggleExpand = (id) => {
    setExpandedItems((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const folder = getWorkspaceFolders(aiFolders, activeWorkspace).find((entry) => entry.id === activeFolderId)

  const folderItems = useMemo(() => {
    let list = getFolderItems(items, activeFolderId)
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase()
      list = list.filter((item) =>
        item.title.toLowerCase().includes(query) ||
        stripHtml(item.body).toLowerCase().includes(query) ||
        item.tags?.some((tag) => tag.toLowerCase().includes(query))
      )
    }
    return list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0))
  }, [activeFolderId, items, searchQuery])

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
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="note-list-title">{folder.name}</div>
        </div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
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
          folderItems.map((item) => {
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
                origin={item.createdBy === 'ai' ? 'ai' : item.messy ? 'messy' : null}
                expandable={hasChildren}
                expanded={isExpanded}
                onToggleExpand={() => toggleExpand(item.id)}
                trailing={(
                  <button
                    className="icon-btn note-item-delete"
                    onClick={(e) => {
                      e.stopPropagation()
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
                  extraProps={(child) => ({
                    origin: child.createdBy === 'ai' ? 'ai' : child.messy ? 'messy' : null,
                  })}
                />
              </PaneListItem>
            )
          })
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
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)

  const allItems = getUnorganizedItems(items, aiFolders, activeWorkspace)
  const displayItems = useMemo(() => {
    if (!searchQuery.trim()) return allItems
    const query = searchQuery.toLowerCase()
    return allItems.filter((item) => item.title.toLowerCase().includes(query))
  }, [allItems, searchQuery])

  useEffect(() => {
    if (displayItems.length === 0) return
    if (!displayItems.some((item) => item.id === activeItemId)) {
      setActiveItem(displayItems[0].id)
    }
  }, [activeItemId, displayItems, setActiveItem])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-title">Unorganized</div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
          displayItems.map((item) => (
            <PaneListItem
              key={item.id}
              itemId={item.id}
              active={activeItemId === item.id}
              title={item.title}
              onClick={() => setActiveItem(item.id)}
              checkboxState={item.type === 'todo' ? item.status === 'done' : null}
              onToggleCheck={item.type === 'todo' ? () => toggleItemDone(item.id) : undefined}
              done={item.type === 'todo' && item.status === 'done'}
              dueDate={item.dueDate}
            />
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
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)

  const allTodos = getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => item.type === 'todo' && !item.parentItemId)
  const todos = useMemo(() => {
    if (!searchQuery.trim()) return allTodos
    const query = searchQuery.toLowerCase()
    return allTodos.filter((item) => item.title.toLowerCase().includes(query))
  }, [allTodos, searchQuery])
  const open = todos.filter((item) => item.status !== 'done')
  const done = todos.filter((item) => item.status === 'done')

  useEffect(() => {
    if (todos.length === 0) return
    if (!todos.some((item) => item.id === activeItemId)) {
      setActiveItem(todos[0].id)
    }
  }, [activeItemId, setActiveItem, todos])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-title">All Todos</div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search todos..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
            {open.map((item) => (
              <PaneListItem
                key={item.id}
                itemId={item.id}
                active={activeItemId === item.id}
                title={item.title}
                onClick={() => setActiveItem(item.id)}
                checkboxState={item.status === 'done'}
                onToggleCheck={() => toggleItemDone(item.id)}
                done={item.status === 'done'}
                dueDate={item.dueDate}
              />
            ))}
            {done.length > 0 && (
              <>
                <div className="folder-section-label" style={{ padding: '12px 8px 4px' }}>
                  Done
                </div>
                {done.map((item) => (
                  <PaneListItem
                    key={item.id}
                    itemId={item.id}
                    active={activeItemId === item.id}
                    title={item.title}
                    onClick={() => setActiveItem(item.id)}
                    checkboxState={item.status === 'done'}
                    onToggleCheck={() => toggleItemDone(item.id)}
                    done={item.status === 'done'}
                    dueDate={item.dueDate}
                  />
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
          focusItems.map((item) => (
            <PaneListItem
              key={item.id}
              itemId={item.id}
              active={activeItemId === item.id}
              title={item.title}
              onClick={() => setActiveItem(item.id)}
              checkboxState={item.type === 'todo' ? item.status === 'done' : null}
              onToggleCheck={item.type === 'todo' ? () => toggleItemDone(item.id) : undefined}
              done={item.type === 'todo' && item.status === 'done'}
              dueDate={item.dueDate}
            />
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
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setSearchQuery = useStore((s) => s.setSearchQuery)
  const toggleItemDone = useStore((s) => s.toggleItemDone)
  const activeTag = useStore((s) => s.activeTag)

  const wsItems = getWorkspaceItems(items, aiFolders, activeWorkspace)
  const allTaggedItems = wsItems.filter((item) => (item.tags || []).includes(activeTag))
  const taggedItems = useMemo(() => {
    if (!searchQuery.trim()) return allTaggedItems
    const query = searchQuery.toLowerCase()
    return allTaggedItems.filter((item) => item.title.toLowerCase().includes(query))
  }, [allTaggedItems, searchQuery])

  useEffect(() => {
    if (taggedItems.length === 0) return
    if (!taggedItems.some((item) => item.id === activeItemId)) {
      setActiveItem(taggedItems[0].id)
    }
  }, [activeItemId, taggedItems, setActiveItem])

  return (
    <div className="note-list">
      <div className="note-list-header">
        <div className="note-list-title">#{activeTag}</div>
        <div className="note-list-search">
          <Search className="icon" />
          <input
            type="text"
            placeholder="Search..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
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
          taggedItems.map((item) => (
            <PaneListItem
              key={item.id}
              itemId={item.id}
              active={activeItemId === item.id}
              title={item.title}
              onClick={() => setActiveItem(item.id)}
              checkboxState={item.type === 'todo' ? item.status === 'done' : null}
              onToggleCheck={item.type === 'todo' ? () => toggleItemDone(item.id) : undefined}
              done={item.type === 'todo' && item.status === 'done'}
              dueDate={item.dueDate}
            />
          ))
        )}
      </div>
    </div>
  )
}
