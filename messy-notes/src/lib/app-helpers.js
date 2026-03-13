import { format, isPast, isToday } from 'date-fns'
import { INBOX_LABEL, RESTORED_FOLDER_SECTIONS } from './restored-workspace'

export { INBOX_LABEL }

const PRIORITY_WEIGHT = {
  high: 0,
  p1: 0,
  normal: 1,
  medium: 1,
  low: 2,
}

const STATUS_WEIGHT = {
  open: 0,
  'in-progress': 1,
  blocked: 2,
  done: 3,
}

export const FOLDER_SECTIONS = RESTORED_FOLDER_SECTIONS

const FOLDER_SECTION_IDS = new Set(FOLDER_SECTIONS.map((section) => section.id))

export function stripHtml(value = '') {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
}

function createHtmlDoc(html = '') {
  if (typeof window === 'undefined' || typeof window.DOMParser === 'undefined') return null
  return new window.DOMParser().parseFromString(html, 'text/html')
}

export function extractTextBlocks(html = '') {
  const doc = createHtmlDoc(html)
  if (!doc) {
    const text = stripHtml(html)
    return text ? [text] : []
  }

  const blocks = Array.from(doc.body.querySelectorAll('p, li, h1, h2, h3, h4, h5, h6, blockquote, pre'))
    .map((node) => node.textContent?.replace(/\s+/g, ' ').trim() || '')
    .filter(Boolean)

  if (blocks.length > 0) return blocks

  const fallback = stripHtml(doc.body.innerHTML)
  return fallback ? [fallback] : []
}

export function findSourceRange(body = '', snippet = '') {
  const blocks = extractTextBlocks(body)
  const normalizedSnippet = String(snippet || '').replace(/\s+/g, ' ').trim().toLowerCase()
  if (!normalizedSnippet || blocks.length === 0) return null

  let bestIndex = -1
  let bestScore = 0

  blocks.forEach((block, index) => {
    const normalizedBlock = block.toLowerCase()
    if (normalizedBlock.includes(normalizedSnippet) || normalizedSnippet.includes(normalizedBlock)) {
      bestIndex = index
      bestScore = 1
      return
    }

    const snippetWords = normalizedSnippet.split(/\s+/).filter(Boolean)
    if (snippetWords.length === 0) return

    const matched = snippetWords.filter((word) => normalizedBlock.includes(word)).length
    const score = matched / snippetWords.length
    if (score > bestScore) {
      bestScore = score
      bestIndex = index
    }
  })

  if (bestIndex === -1 || bestScore < 0.34) return null

  return {
    startBlock: bestIndex,
    endBlock: bestIndex,
  }
}

export function getWorkspaceItems(items, aiFolders, activeWorkspace) {
  const foldersById = new Map(aiFolders.map((folder) => [folder.id, folder]))

  return items.filter((item) => {
    if (item.archived) return false
    if (activeWorkspace === 'all') return true

    if (item.workspace === activeWorkspace) return true

    if (item.folderId) {
      const folder = foldersById.get(item.folderId)
      if (folder?.workspace === activeWorkspace) return true
    }

    return false
  })
}

export function getMessyItems(items, aiFolders, activeWorkspace) {
  return getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => item.messy && !item.parentItemId)
}

export function getOrganizedItems(items, aiFolders, activeWorkspace) {
  return getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => !item.messy)
}

export function getFolderItems(items, folderId) {
  return items.filter((item) => item.folderId === folderId && !item.parentItemId && !item.archived)
}

export function getChildItems(items, parentId) {
  return items.filter((item) => item.parentItemId === parentId && !item.archived)
}

export function getLinkedItems(items, sourceId) {
  return items.filter((item) => (item.linkedNoteIds || []).includes(sourceId))
}

export function getItemSourceLinks(item) {
  return Array.isArray(item?.sourceLinks) ? item.sourceLinks : []
}

export function getUnorganizedItems(items, aiFolders, activeWorkspace) {
  return getWorkspaceItems(items, aiFolders, activeWorkspace)
    .filter((item) => !item.folderId && !item.parentItemId && !item.messy)
}

export function getItemBreadcrumbs(items, itemId) {
  const crumbs = []
  let current = items.find((item) => item.id === itemId)

  while (current?.parentItemId) {
    const parent = items.find((item) => item.id === current.parentItemId)
    if (!parent) break
    crumbs.unshift({ id: parent.id, title: parent.title || 'Untitled' })
    current = parent
  }

  return crumbs
}

export function getWorkspaceFolders(aiFolders, activeWorkspace) {
  if (activeWorkspace === 'all') return aiFolders
  return aiFolders.filter((folder) => !folder.workspace || folder.workspace === activeWorkspace)
}

export function getFolderParaType(folder) {
  return FOLDER_SECTION_IDS.has(folder?.paraType) ? folder.paraType : 'project'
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

export function groupRootFoldersBySection(folders) {
  const { rootFolders, childMap } = buildFolderTree(folders)
  const rootFoldersBySection = new Map(FOLDER_SECTIONS.map((section) => [section.id, []]))

  rootFolders.forEach((folder) => {
    rootFoldersBySection.get(getFolderParaType(folder)).push(folder)
  })

  return { childMap, rootFoldersBySection }
}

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

export function getItemTimestamp(item) {
  return item.updatedAt || item.createdAt || Date.now()
}

export function sortItems(items, sortBy = 'date') {
  const list = [...items]

  if (sortBy === 'manual') return list

  if (sortBy === 'alphabetical') {
    return list.sort((a, b) => (a.title || '').localeCompare(b.title || ''))
  }

  if (sortBy === 'priority') {
    return list.sort((a, b) => {
      const priorityDelta = (PRIORITY_WEIGHT[a.priority] ?? 9) - (PRIORITY_WEIGHT[b.priority] ?? 9)
      if (priorityDelta !== 0) return priorityDelta
      return getItemTimestamp(b) - getItemTimestamp(a)
    })
  }

  if (sortBy === 'status') {
    return list.sort((a, b) => {
      const statusDelta = (STATUS_WEIGHT[a.status] ?? 9) - (STATUS_WEIGHT[b.status] ?? 9)
      if (statusDelta !== 0) return statusDelta
      return getItemTimestamp(b) - getItemTimestamp(a)
    })
  }

  if (sortBy === 'dueDate') {
    return list.sort((a, b) => {
      const aTime = a.dueDate ? new Date(a.dueDate).getTime() : Number.MAX_SAFE_INTEGER
      const bTime = b.dueDate ? new Date(b.dueDate).getTime() : Number.MAX_SAFE_INTEGER
      if (aTime !== bTime) return aTime - bTime
      return getItemTimestamp(b) - getItemTimestamp(a)
    })
  }

  return list.sort((a, b) => getItemTimestamp(b) - getItemTimestamp(a))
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

export function getNoteCoverage(note, items) {
  const blocks = extractTextBlocks(note?.body || '')
  const covered = new Set()
  const sourceLinks = []

  items.forEach((item) => {
    ;(item.sourceLinks || []).forEach((link) => {
      if (link.sourceItemId !== note.id) return
      sourceLinks.push({ item, link })
      if (!link.sourceRange) return
      const start = Math.max(0, link.sourceRange.startBlock ?? 0)
      const end = Math.min(blocks.length - 1, link.sourceRange.endBlock ?? start)
      for (let index = start; index <= end; index += 1) {
        covered.add(index)
      }
    })
  })

  return {
    blocks,
    totalBlocks: blocks.length,
    coveredBlocks: covered.size,
    coveredIndexes: covered,
    linkedCount: sourceLinks.length,
  }
}

export function parseChecklistItems(html = '') {
  const doc = createHtmlDoc(html)
  if (!doc) return []

  return Array.from(doc.body.querySelectorAll('ul[data-type="taskList"] li'))
    .map((node, index) => {
      const text = node.textContent?.replace(/\s+/g, ' ').trim() || ''
      const checkbox = node.querySelector('input[type="checkbox"]')
      return text ? {
        id: `check-${index}-${text.slice(0, 16)}`,
        text,
        checked: Boolean(checkbox?.checked),
      } : null
    })
    .filter(Boolean)
}
