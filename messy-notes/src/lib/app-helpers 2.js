import { format, isPast, isToday } from 'date-fns'

export function stripHtml(value = '') {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

// --- Item queries (unified model) ---

/** Get all non-archived items in a workspace */
export function getWorkspaceItems(items, aiFolders, activeWorkspace) {
  const foldersById = new Map(aiFolders.map((f) => [f.id, f]))

  return items.filter((item) => {
    if (item.archived) return false
    if (activeWorkspace === 'all') return true

    // Direct workspace match
    if (item.workspace === activeWorkspace) return true

    // Folder-based workspace
    if (item.folderId) {
      const folder = foldersById.get(item.folderId)
      if (folder?.workspace === activeWorkspace) return true
    }

    return false
  })
}

/** Get messy items — smart filter: all items with messy flag, regardless of folder */
export function getMessyItems(items, aiFolders, activeWorkspace) {
  return getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => item.messy && !item.parentItemId)
}

/** Get organized items (have a folder OR created by AI) */
export function getOrganizedItems(items, aiFolders, activeWorkspace) {
  return getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => item.folderId || item.createdBy === 'ai')
}

/** Get items in a specific folder (top-level only) */
export function getFolderItems(items, folderId) {
  return items.filter((item) => item.folderId === folderId && !item.parentItemId && !item.archived)
}

/** Get child items of a parent */
export function getChildItems(items, parentId) {
  return items.filter((item) => item.parentItemId === parentId && !item.archived)
}

/** Get items linked to a source item */
export function getLinkedItems(items, sourceId) {
  return items.filter((item) => (item.linkedNoteIds || []).includes(sourceId))
}

/** Get unorganized items (no folder, created by AI) */
export function getUnorganizedItems(items, aiFolders, activeWorkspace) {
  return getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => !item.folderId && item.createdBy === 'ai' && !item.parentItemId)
}

/** Get breadcrumb chain for a sub-item (parent → grandparent → ...) */
export function getItemBreadcrumbs(items, itemId) {
  const crumbs = []
  let current = items.find((i) => i.id === itemId)
  while (current?.parentItemId) {
    const parent = items.find((i) => i.id === current.parentItemId)
    if (!parent) break
    crumbs.unshift({ id: parent.id, title: parent.title || 'Untitled' })
    current = parent
  }
  return crumbs
}

// --- Folder helpers ---

export function getWorkspaceFolders(aiFolders, activeWorkspace) {
  if (activeWorkspace === 'all') return aiFolders
  return aiFolders.filter((folder) => !folder.workspace || folder.workspace === activeWorkspace)
}

export function getFolderContentCount(folderId, items) {
  return items.filter((item) => item.folderId === folderId && !item.archived).length
}

export function buildFolderTree(folders) {
  const rootFolders = folders.filter((folder) => !folder.parentId)
  const childMap = new Map()

  folders.forEach((folder) => {
    if (!folder.parentId) return
    if (!childMap.has(folder.parentId)) childMap.set(folder.parentId, [])
    childMap.get(folder.parentId).push(folder)
  })

  return { rootFolders, childMap }
}

// --- Todo helpers ---

export function getTodayFocusItems(items) {
  const openItems = items.filter((item) => item.type === 'todo' && item.status !== 'done' && !item.parentItemId)
  const highPriority = openItems.filter((item) => item.priority === 'high' || item.priority === 'p1')
  return (highPriority.length > 0 ? highPriority : openItems).slice(0, 3)
}

export function getAllTags(items) {
  const tagSet = new Set()
  items.forEach((item) => {
    ;(item.tags || []).forEach((tag) => tagSet.add(tag))
  })
  return Array.from(tagSet).sort()
}

// --- Date helpers ---

export function getItemTimestamp(item) {
  return item.updatedAt || item.createdAt || Date.now()
}

export function formatDueDate(dueDate) {
  if (!dueDate) return null
  const date = new Date(dueDate)
  if (isToday(date)) return 'Today'
  return format(date, 'MMM d')
}

export function isDueDateOverdue(dueDate) {
  if (!dueDate) return false
  return isPast(new Date(dueDate)) && !isToday(new Date(dueDate))
}
