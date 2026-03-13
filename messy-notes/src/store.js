import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import { nanoid } from 'nanoid'
import {
  INBOX_LABEL,
  RESTORED_FOLDER_ORDER,
  RESTORED_FOLDER_SECTION_BY_NAME,
  getRestoredWorkspaceTabs,
} from './lib/restored-workspace'

const DEFAULT_WORKSPACES = ['all', 'personal', 'work', 'side project']
const FOLDER_SECTION_IDS = new Set(['project', 'dev', 'media'])

function normalizeParaType(value) {
  return FOLDER_SECTION_IDS.has(value) ? value : 'project'
}

function sanitizeTags(tags = []) {
  return Array.from(
    new Set(
      (Array.isArray(tags) ? tags : String(tags).split(','))
        .map((tag) => String(tag).trim())
        .filter(Boolean)
    )
  )
}

function collectTreeIds(collection, rootId, parentField) {
  const ids = new Set([rootId])
  let changed = true

  while (changed) {
    changed = false
    collection.forEach((entry) => {
      if (entry[parentField] && ids.has(entry[parentField]) && !ids.has(entry.id)) {
        ids.add(entry.id)
        changed = true
      }
    })
  }

  return ids
}

function normalizeSourceLinks(sourceLinks = [], linkedNoteIds = [], sourceSnippet = null, sourceRange = null) {
  const next = []
  const seen = new Set()
  const input = Array.isArray(sourceLinks) ? sourceLinks : []

  input.forEach((link) => {
    if (!link?.sourceItemId) return
    const key = `${link.sourceItemId}:${link.sourceSnippet || ''}`
    if (seen.has(key)) return
    seen.add(key)
    next.push({
      sourceItemId: link.sourceItemId,
      sourceSnippet: link.sourceSnippet || null,
      sourceRange: link.sourceRange || null,
      lastSyncedAt: link.lastSyncedAt || Date.now(),
    })
  })

  ;(linkedNoteIds || []).forEach((sourceItemId) => {
    if (!sourceItemId) return
    const key = `${sourceItemId}:${sourceSnippet || ''}`
    if (seen.has(key)) return
    seen.add(key)
    next.push({
      sourceItemId,
      sourceSnippet,
      sourceRange,
      lastSyncedAt: Date.now(),
    })
  })

  return next
}

function normalizeItem(item) {
  const sourceLinks = normalizeSourceLinks(
    item.sourceLinks,
    item.linkedNoteIds,
    item.sourceSnippet || null,
    item.sourceRange || null
  )

  return {
    ...item,
    tags: sanitizeTags(item.tags || []),
    history: Array.isArray(item.history) ? item.history : [],
    sourceLinks,
    linkedNoteIds: Array.from(new Set(sourceLinks.map((link) => link.sourceItemId))),
    sourceSnippet: item.sourceSnippet || sourceLinks[0]?.sourceSnippet || null,
    sourceRange: item.sourceRange || sourceLinks[0]?.sourceRange || null,
  }
}

function serializeHistoryValue(field, value) {
  if (field === 'tags') return sanitizeTags(value || []).join(', ')
  if (field === 'body') {
    const plain = String(value || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()
    return plain ? `${plain.slice(0, 120)}${plain.length > 120 ? '…' : ''}` : ''
  }
  if (field === 'sourceLinks') return `${(value || []).length} source link${(value || []).length === 1 ? '' : 's'}`
  if (typeof value === 'boolean') return value ? 'yes' : 'no'
  return value ?? ''
}

function pushHistoryEntries(item, previous, updates, actor = 'user', reason = 'edit') {
  const trackedFields = ['title', 'body', 'priority', 'status', 'dueDate', 'tags', 'folderId', 'messy', 'type', 'sourceLinks']

  trackedFields.forEach((field) => {
    if (!(field in updates)) return
    const before = serializeHistoryValue(field, previous[field])
    const after = serializeHistoryValue(field, item[field])
    if (before === after) return

    item.history.unshift({
      id: nanoid(),
      at: Date.now(),
      actor,
      reason,
      field,
      from: before,
      to: after,
    })
  })

  item.history = item.history.slice(0, 40)
}

function moveBlock(list, movingIds, insertIndex) {
  const block = list.filter((entry) => movingIds.has(entry.id))
  const remaining = list.filter((entry) => !movingIds.has(entry.id))
  const boundedIndex = Math.max(0, Math.min(insertIndex, remaining.length))
  remaining.splice(boundedIndex, 0, ...block)
  return remaining
}

function cascadeItemPlacement(items, rootId, folderId, workspace) {
  const descendantIds = collectTreeIds(items, rootId, 'parentItemId')
  descendantIds.delete(rootId)

  items.forEach((entry) => {
    if (!descendantIds.has(entry.id)) return
    entry.folderId = folderId || null
    entry.workspace = workspace || entry.workspace
    entry.updatedAt = Date.now()
  })
}

function cascadeFolderWorkspace(folders, rootId, workspace) {
  const descendantIds = collectTreeIds(folders, rootId, 'parentId')
  descendantIds.delete(rootId)

  folders.forEach((entry) => {
    if (descendantIds.has(entry.id)) entry.workspace = workspace || entry.workspace
  })
}

function cascadeFolderParaType(folders, rootId, paraType) {
  const descendantIds = collectTreeIds(folders, rootId, 'parentId')
  descendantIds.delete(rootId)

  folders.forEach((entry) => {
    if (descendantIds.has(entry.id)) entry.paraType = paraType
  })
}

function isBlankBootstrapItem(item) {
  const title = String(item?.title || '').trim()
  const body = String(item?.body || '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()

  return (
    !title &&
    !body &&
    !item?.folderId &&
    !item?.parentItemId &&
    !item?.archived
  )
}

function shouldRestoreWorkspace(state) {
  if ((state.aiFolders || []).length > 0) return false

  const items = state.items || []
  if (items.length === 0) return true
  if (items.length !== 1) return false

  return isBlankBootstrapItem(items[0])
}

function restoreWorkspaceFromSnapshot(state) {
  const now = Date.now()
  const folderIds = new Map()

  state.aiFolders = RESTORED_FOLDER_ORDER.map((name, index) => {
    const id = nanoid()
    folderIds.set(name, id)

    return {
      id,
      name,
      parentId: null,
      icon: null,
      manual: true,
      workspace: 'personal',
      paraType: normalizeParaType(RESTORED_FOLDER_SECTION_BY_NAME[name]),
      createdAt: now + index,
      updatedAt: now + index,
    }
  })

  state.items = getRestoredWorkspaceTabs().map((tab, index) => {
    const folderId = tab.folderName === INBOX_LABEL ? null : folderIds.get(tab.folderName) || null

    return normalizeItem({
      id: nanoid(),
      title: tab.title,
      body: '',
      type: 'note',
      messy: !folderId,
      status: 'open',
      folderId,
      workspace: 'personal',
      createdBy: 'user',
      userEdited: false,
      linkedNoteIds: [],
      sourceLinks: [],
      sourceRange: null,
      sourceSnippet: null,
      priority: 'normal',
      tags: [],
      dueDate: null,
      parentItemId: null,
      createdAt: now + RESTORED_FOLDER_ORDER.length + index,
      updatedAt: now + RESTORED_FOLDER_ORDER.length + index,
      archived: false,
      archivedAt: null,
      history: [],
    })
  })

  state.activeView = 'all'
  state.listViewMode = 'organized'
  state.listSortBy = 'manual'
  state.activeWorkspace = 'all'
  state.activeFolderId = folderIds.get('Sortie') || null
  state.activeItemId = state.items[0]?.id || null
  state.searchQuery = ''
  state.activeTag = null
  state.quickAddType = 'note'
  state.hasSeenFirstRun = true
}

const useStore = create(
  persist(
    immer((set) => ({
      // --- Items (unified: notes + todos, messy + organized) ---
      items: [],
      activeItemId: null,
      noteJumpHighlight: null,
      searchQuery: '',
      activeTag: null,
      restoreSortieSnapshot: () => {
        set((s) => {
          restoreWorkspaceFromSnapshot(s)
        })
      },

      createItem: (overrides = {}) => {
        const id = nanoid()
        const now = Date.now()
        set((s) => {
          s.items.unshift(normalizeItem({
            id,
            title: '',
            body: '',
            type: s.quickAddType || 'note',
            messy: true,
            status: 'open',
            folderId: null,
            workspace: s.activeWorkspace === 'all' ? 'personal' : s.activeWorkspace,
            createdBy: 'user',
            userEdited: false,
            linkedNoteIds: [],
            sourceLinks: [],
            sourceRange: null,
            sourceSnippet: null,
            priority: 'normal',
            tags: [],
            dueDate: null,
            parentItemId: null,
            createdAt: now,
            updatedAt: now,
            archived: false,
            archivedAt: null,
            history: [],
            ...overrides,
          }))
          s.activeItemId = id
        })
        return id
      },

      updateItem: (id, updates, meta = {}) => {
        set((s) => {
          const item = s.items.find((entry) => entry.id === id)
          if (!item) return

          const previous = JSON.parse(JSON.stringify(item))
          const nextUpdates = { ...updates }

          if ('tags' in nextUpdates) {
            nextUpdates.tags = sanitizeTags(nextUpdates.tags || [])
          }

          if ('sourceLinks' in nextUpdates || 'linkedNoteIds' in nextUpdates || 'sourceSnippet' in nextUpdates || 'sourceRange' in nextUpdates) {
            const sourceLinks = normalizeSourceLinks(
              nextUpdates.sourceLinks !== undefined ? nextUpdates.sourceLinks : item.sourceLinks,
              nextUpdates.linkedNoteIds !== undefined ? nextUpdates.linkedNoteIds : item.linkedNoteIds,
              nextUpdates.sourceSnippet !== undefined ? nextUpdates.sourceSnippet : item.sourceSnippet,
              nextUpdates.sourceRange !== undefined ? nextUpdates.sourceRange : item.sourceRange
            )
            nextUpdates.sourceLinks = sourceLinks
            nextUpdates.linkedNoteIds = Array.from(new Set(sourceLinks.map((link) => link.sourceItemId)))
            if (nextUpdates.sourceSnippet === undefined) {
              nextUpdates.sourceSnippet = sourceLinks[0]?.sourceSnippet || null
            }
            if (nextUpdates.sourceRange === undefined) {
              nextUpdates.sourceRange = sourceLinks[0]?.sourceRange || null
            }
          }

          Object.assign(item, nextUpdates)
          item.updatedAt = meta.touchUpdatedAt === false ? item.updatedAt : Date.now()

          const touchesEditableField = ['title', 'body', 'priority', 'status', 'dueDate', 'tags', 'folderId', 'messy', 'type'].some((field) => field in nextUpdates)
          if (meta.markUserEdited !== false && touchesEditableField) {
            item.userEdited = true
          }

          const normalized = normalizeItem(item)
          Object.assign(item, normalized)

          if (meta.logHistory !== false) {
            pushHistoryEntries(item, previous, nextUpdates, meta.actor || 'user', meta.reason || 'edit')
          }
        })
      },

      appendHistory: (id, entry) => {
        set((s) => {
          const item = s.items.find((candidate) => candidate.id === id)
          if (!item) return
          item.history = Array.isArray(item.history) ? item.history : []
          item.history.unshift({
            id: nanoid(),
            at: Date.now(),
            actor: 'system',
            reason: 'note',
            ...entry,
          })
          item.history = item.history.slice(0, 40)
        })
      },

      deleteItem: (id) => {
        set((s) => {
          s.items.forEach((entry) => {
            if (entry.parentItemId === id) entry.parentItemId = null
          })
          s.items.forEach((entry) => {
            if (entry.linkedNoteIds?.includes(id)) {
              entry.linkedNoteIds = entry.linkedNoteIds.filter((linkedId) => linkedId !== id)
              entry.sourceLinks = (entry.sourceLinks || []).filter((link) => link.sourceItemId !== id)
            }
          })
          s.items = s.items.filter((entry) => entry.id !== id)
          if (s.activeItemId === id) {
            s.activeItemId = s.items.find((entry) => !entry.archived)?.id || null
          }
        })
      },

      archiveItem: (id) => {
        set((s) => {
          const idsToArchive = collectTreeIds(s.items, id, 'parentItemId')
          s.items.forEach((entry) => {
            if (!idsToArchive.has(entry.id)) return
            entry.archived = true
            entry.archivedAt = Date.now()
          })
          if (s.activeItemId && idsToArchive.has(s.activeItemId)) {
            const next = s.items.find((entry) => !entry.archived && !idsToArchive.has(entry.id))
            s.activeItemId = next?.id || null
          }
        })
      },

      unarchiveItem: (id) => {
        set((s) => {
          const idsToRestore = collectTreeIds(s.items, id, 'parentItemId')
          s.items.forEach((entry) => {
            if (!idsToRestore.has(entry.id)) return
            entry.archived = false
            entry.archivedAt = null
          })
        })
      },

      setActiveItem: (id) => set((s) => { s.activeItemId = id }),
      setNoteJumpHighlight: (payload) => set((s) => { s.noteJumpHighlight = payload }),
      setSearchQuery: (query) => set((s) => { s.searchQuery = query }),
      setActiveTag: (tag) => set((s) => { s.activeTag = tag }),

      moveItemToFolder: (id, folderId) => {
        set((s) => {
          const item = s.items.find((entry) => entry.id === id)
          if (!item) return
          if (!folderId && !item.messy) return

          const targetFolder = folderId ? s.aiFolders.find((entry) => entry.id === folderId) : null
          item.folderId = folderId || null
          item.parentItemId = null
          item.workspace = targetFolder?.workspace || item.workspace
          item.updatedAt = Date.now()

          cascadeItemPlacement(s.items, id, folderId, targetFolder?.workspace || item.workspace)
        })
      },

      moveItemToParent: (id, parentId) => {
        set((s) => {
          const item = s.items.find((entry) => entry.id === id)
          const parent = s.items.find((entry) => entry.id === parentId)
          if (!item || !parent || id === parentId) return

          const movingIds = collectTreeIds(s.items, id, 'parentItemId')
          if (movingIds.has(parentId)) return

          const parentBlockIds = collectTreeIds(s.items, parentId, 'parentItemId')
          item.parentItemId = parentId
          item.folderId = parent.folderId
          item.workspace = parent.workspace
          item.updatedAt = Date.now()
          cascadeItemPlacement(s.items, id, parent.folderId, parent.workspace)

          const remaining = s.items.filter((entry) => !movingIds.has(entry.id))
          const insertIndex = remaining.findIndex((entry) => parentBlockIds.has(entry.id))
          const targetIndex = insertIndex === -1
            ? remaining.length
            : remaining.findIndex((entry, index) => index > insertIndex && !parentBlockIds.has(entry.id))

          s.items = moveBlock(
            s.items,
            movingIds,
            targetIndex === -1 ? remaining.length : targetIndex
          )
        })
      },

      moveItemRelative: (id, targetId, position = 'after') => {
        set((s) => {
          if (id === targetId) return
          const item = s.items.find((entry) => entry.id === id)
          const target = s.items.find((entry) => entry.id === targetId)
          if (!item || !target) return

          const movingIds = collectTreeIds(s.items, id, 'parentItemId')
          if (movingIds.has(targetId)) return

          item.parentItemId = target.parentItemId || null
          item.folderId = target.folderId || null
          item.workspace = target.workspace
          item.updatedAt = Date.now()
          cascadeItemPlacement(s.items, id, target.folderId, target.workspace)

          const remaining = s.items.filter((entry) => !movingIds.has(entry.id))
          const targetIndex = remaining.findIndex((entry) => entry.id === targetId)
          if (targetIndex === -1) return

          const targetTreeIds = collectTreeIds(remaining, targetId, 'parentItemId')
          const insertIndex = position === 'before'
            ? targetIndex
            : (() => {
                const nextIndex = remaining.findIndex((entry, index) => index > targetIndex && !targetTreeIds.has(entry.id))
                return nextIndex === -1 ? remaining.length : nextIndex
              })()

          s.items = moveBlock(s.items, movingIds, insertIndex)
        })
      },

      toggleMessy: (id) => {
        set((s) => {
          const item = s.items.find((entry) => entry.id === id)
          if (!item) return
          item.messy = !item.messy
          item.updatedAt = Date.now()
          item.history = Array.isArray(item.history) ? item.history : []
          item.history.unshift({
            id: nanoid(),
            at: Date.now(),
            actor: 'user',
            reason: 'edit',
            field: 'messy',
            from: item.messy ? 'organized' : 'messy',
            to: item.messy ? 'messy' : 'organized',
          })
        })
      },

      createSubItem: (parentId, overrides = {}) => {
        const id = nanoid()
        const now = Date.now()
        set((s) => {
          const parent = s.items.find((entry) => entry.id === parentId)
          if (!parent) return

          const parentTreeIds = collectTreeIds(s.items, parentId, 'parentItemId')
          const insertAfterIndex = s.items.findIndex((entry, index) => {
            if (!parentTreeIds.has(entry.id)) return false
            const next = s.items[index + 1]
            return !next || !parentTreeIds.has(next.id)
          })

          const record = normalizeItem({
            id,
            title: '',
            body: '',
            type: s.quickAddType || 'todo',
            messy: false,
            status: 'open',
            folderId: parent.folderId,
            workspace: parent.workspace,
            createdBy: 'user',
            userEdited: false,
            linkedNoteIds: [],
            sourceLinks: [],
            sourceRange: null,
            sourceSnippet: null,
            priority: 'normal',
            tags: [],
            dueDate: null,
            parentItemId: parentId,
            createdAt: now,
            updatedAt: now,
            archived: false,
            archivedAt: null,
            history: [],
            ...overrides,
          })

          s.items.splice(insertAfterIndex + 1, 0, record)
          s.activeItemId = id
        })
        return id
      },

      toggleItemType: (id) => {
        set((s) => {
          const item = s.items.find((entry) => entry.id === id)
          if (!item) return
          const previousType = item.type
          item.type = item.type === 'todo' ? 'note' : 'todo'
          if (item.type === 'note') item.status = 'open'
          item.updatedAt = Date.now()
          item.history = Array.isArray(item.history) ? item.history : []
          item.history.unshift({
            id: nanoid(),
            at: Date.now(),
            actor: 'user',
            reason: 'edit',
            field: 'type',
            from: previousType,
            to: item.type,
          })
        })
      },

      toggleItemDone: (id) => {
        set((s) => {
          const item = s.items.find((entry) => entry.id === id)
          if (!item || item.type !== 'todo') return
          const previousStatus = item.status
          item.status = item.status === 'done' ? 'open' : 'done'
          item.updatedAt = Date.now()
          item.history = Array.isArray(item.history) ? item.history : []
          item.history.unshift({
            id: nanoid(),
            at: Date.now(),
            actor: 'user',
            reason: 'toggle',
            field: 'status',
            from: previousStatus,
            to: item.status,
          })
        })
      },

      linkItemToSource: (itemId, sourceId, sourceSnippet = '', sourceRange = null) => {
        set((s) => {
          const item = s.items.find((entry) => entry.id === itemId)
          if (!item || !sourceId) return
          const sourceLinks = normalizeSourceLinks(
            [
              ...(item.sourceLinks || []),
              {
                sourceItemId: sourceId,
                sourceSnippet: sourceSnippet || null,
                sourceRange: sourceRange || null,
                lastSyncedAt: Date.now(),
              },
            ],
            item.linkedNoteIds,
            sourceSnippet || item.sourceSnippet,
            sourceRange || item.sourceRange
          )
          item.sourceLinks = sourceLinks
          item.linkedNoteIds = Array.from(new Set(sourceLinks.map((link) => link.sourceItemId)))
          item.sourceSnippet = sourceSnippet || item.sourceSnippet
          item.sourceRange = sourceRange || item.sourceRange
        })
      },

      // --- Workspaces ---
      workspaces: DEFAULT_WORKSPACES,
      activeWorkspace: 'all',

      setActiveWorkspace: (workspace) => set((s) => { s.activeWorkspace = workspace }),

      addWorkspace: (name) => {
        const trimmed = String(name || '').trim().toLowerCase()
        if (!trimmed || trimmed === 'all') return null
        set((s) => {
          if (!s.workspaces.includes(trimmed)) {
            s.workspaces.push(trimmed)
          }
        })
        return trimmed
      },

      renameWorkspace: (currentName, nextName) => {
        const current = String(currentName || '').trim().toLowerCase()
        const next = String(nextName || '').trim().toLowerCase()
        if (!current || !next || current === 'all' || next === 'all') return

        set((s) => {
          if (s.workspaces.includes(next)) return
          s.workspaces = s.workspaces.map((workspace) => workspace === current ? next : workspace)
          s.aiFolders.forEach((folder) => {
            if (folder.workspace === current) folder.workspace = next
          })
          s.items.forEach((item) => {
            if (item.workspace === current) item.workspace = next
          })
          if (s.activeWorkspace === current) s.activeWorkspace = next
        })
      },

      deleteWorkspace: (name) => {
        const target = String(name || '').trim().toLowerCase()
        if (!target || target === 'all' || target === 'personal') return

        set((s) => {
          s.workspaces = s.workspaces.filter((workspace) => workspace !== target)
          s.aiFolders.forEach((folder) => {
            if (folder.workspace === target) folder.workspace = 'personal'
          })
          s.items.forEach((item) => {
            if (item.workspace === target) item.workspace = 'personal'
          })
          if (s.activeWorkspace === target) s.activeWorkspace = 'personal'
        })
      },

      moveWorkspaceRelative: (workspaceName, targetName, position = 'after') => {
        set((s) => {
          const fromIndex = s.workspaces.findIndex((workspace) => workspace === workspaceName)
          const targetIndex = s.workspaces.findIndex((workspace) => workspace === targetName)
          if (fromIndex === -1 || targetIndex === -1 || fromIndex === targetIndex) return

          const next = [...s.workspaces]
          const [workspace] = next.splice(fromIndex, 1)
          const insertIndex = position === 'before'
            ? (fromIndex < targetIndex ? targetIndex - 1 : targetIndex)
            : (fromIndex < targetIndex ? targetIndex : targetIndex + 1)
          next.splice(insertIndex, 0, workspace)
          s.workspaces = next
        })
      },

      // --- Folders ---
      aiFolders: [],
      activeFolderId: null,

      setActiveFolder: (id) => set((s) => {
        s.activeFolderId = id
        s.activeView = 'folder'
      }),

      addAIFolder: (folder) => {
        const id = nanoid()
        set((s) => {
          const parentFolder = folder.parentId ? s.aiFolders.find((entry) => entry.id === folder.parentId) : null
          s.aiFolders.push({
            ...folder,
            id,
            workspace: parentFolder?.workspace || folder.workspace || null,
            parentId: folder.parentId || null,
            icon: folder.icon || null,
            paraType: normalizeParaType(parentFolder?.paraType || folder.paraType),
            createdAt: folder.createdAt || Date.now(),
            updatedAt: Date.now(),
          })
        })
        return id
      },

      addFolder: (name, parentId = null, workspace = null, icon = null, paraType = 'project') => {
        const id = nanoid()
        set((s) => {
          const parentFolder = parentId ? s.aiFolders.find((entry) => entry.id === parentId) : null
          s.aiFolders.push({
            id,
            name,
            parentId,
            icon,
            manual: true,
            workspace: parentFolder?.workspace || workspace,
            paraType: normalizeParaType(parentFolder?.paraType || paraType),
            createdAt: Date.now(),
            updatedAt: Date.now(),
          })
        })
        return id
      },

      renameFolder: (id, name) => {
        set((s) => {
          const folder = s.aiFolders.find((entry) => entry.id === id)
          if (!folder) return
          folder.name = name
          folder.updatedAt = Date.now()
        })
      },

      updateFolder: (id, updates) => {
        set((s) => {
          const folder = s.aiFolders.find((entry) => entry.id === id)
          if (!folder) return
          const nextUpdates = { ...updates }
          if ('paraType' in nextUpdates) {
            nextUpdates.paraType = normalizeParaType(nextUpdates.paraType)
          }
          Object.assign(folder, nextUpdates, { updatedAt: Date.now() })
          if ('workspace' in nextUpdates) {
            cascadeFolderWorkspace(s.aiFolders, id, folder.workspace)
          }
          if ('paraType' in nextUpdates) {
            cascadeFolderParaType(s.aiFolders, id, folder.paraType)
          }
        })
      },

      moveFolderRelative: (id, targetId, position = 'after') => {
        set((s) => {
          if (id === targetId) return
          const folder = s.aiFolders.find((entry) => entry.id === id)
          const target = s.aiFolders.find((entry) => entry.id === targetId)
          if (!folder || !target) return

          const movingIds = collectTreeIds(s.aiFolders, id, 'parentId')
          if (movingIds.has(targetId)) return

          folder.parentId = position === 'inside' ? targetId : (target.parentId || null)
          folder.workspace = target.workspace || folder.workspace
          folder.paraType = normalizeParaType(target.paraType)
          folder.updatedAt = Date.now()
          cascadeFolderWorkspace(s.aiFolders, id, folder.workspace)
          cascadeFolderParaType(s.aiFolders, id, folder.paraType)

          const remaining = s.aiFolders.filter((entry) => !movingIds.has(entry.id))
          const targetIndex = remaining.findIndex((entry) => entry.id === targetId)
          if (targetIndex === -1) return

          const targetTreeIds = collectTreeIds(remaining, targetId, 'parentId')
          const insertIndex = position === 'before'
            ? targetIndex
            : (() => {
                const nextIndex = remaining.findIndex((entry, index) => index > targetIndex && !targetTreeIds.has(entry.id))
                return nextIndex === -1 ? remaining.length : nextIndex
              })()

          s.aiFolders = moveBlock(s.aiFolders, movingIds, insertIndex)
        })
      },

      moveFolderToSection: (id, paraType) => {
        set((s) => {
          const folder = s.aiFolders.find((entry) => entry.id === id)
          if (!folder) return
          folder.parentId = null
          folder.paraType = normalizeParaType(paraType)
          folder.updatedAt = Date.now()
          cascadeFolderParaType(s.aiFolders, id, folder.paraType)
        })
      },

      deleteFolder: (id) => {
        set((s) => {
          const toDelete = collectTreeIds(s.aiFolders, id, 'parentId')
          s.aiFolders = s.aiFolders.filter((entry) => !toDelete.has(entry.id))
          s.items.forEach((item) => {
            if (toDelete.has(item.folderId)) {
              item.folderId = null
              item.parentItemId = null
            }
          })
          if (toDelete.has(s.activeFolderId)) {
            s.activeFolderId = null
            s.activeView = 'notes'
          }
        })
      },

      // --- Navigation ---
      activeView: 'notes',
      listViewMode: 'messy',
      quickAddType: 'todo',
      listSortBy: 'date',
      sidebarCollapsed: false,
      focusMode: false,
      previewMode: false,

      toggleQuickAddType: () => set((s) => {
        s.quickAddType = s.quickAddType === 'todo' ? 'note' : 'todo'
      }),
      setActiveView: (view) => set((s) => { s.activeView = view }),
      setListViewMode: (mode) => set((s) => { s.listViewMode = mode }),
      setListSortBy: (mode) => set((s) => { s.listSortBy = mode }),
      toggleSidebar: () => set((s) => { s.sidebarCollapsed = !s.sidebarCollapsed }),
      toggleFocusMode: () => set((s) => { s.focusMode = !s.focusMode }),
      togglePreviewMode: () => set((s) => { s.previewMode = !s.previewMode }),

      // --- Settings ---
      apiKey: '',
      themeMode: 'system',
      showSidebarCounts: true,

      setApiKey: (key) => set((s) => { s.apiKey = key }),
      setThemeMode: (mode) => set((s) => { s.themeMode = mode }),
      setShowSidebarCounts: (value) => set((s) => { s.showSidebarCounts = value }),

      // --- AI Status ---
      isOrganizing: false,
      setIsOrganizing: (value) => set((s) => { s.isOrganizing = value }),

      // --- First run ---
      hasSeenFirstRun: false,
      setHasSeenFirstRun: () => set((s) => { s.hasSeenFirstRun = true }),
    })),
    {
      name: 'canvas-store',
      version: 8,
      migrate: (persistedState, version) => {
        if (!persistedState) return persistedState

        const state = { ...persistedState }

        if (version < 2) {
          state.activeView = state.activeView === 'allItems' ? 'all' : (state.activeView || 'notes')
          state.activeItemId = state.activeItemId || null
          state.noteJumpHighlight = null
          state.notes = (state.notes || []).map((note) => ({
            folderId: null,
            archived: false,
            archivedAt: null,
            ...note,
          }))
          state.organizedItems = (state.organizedItems || []).map((item) => ({
            userEdited: false,
            type: 'todo',
            status: 'open',
            priority: 'normal',
            tags: [],
            subtasks: [],
            createdBy: 'ai',
            linkedNoteIds: Array.from(new Set([
              ...(item.linkedNoteIds || []),
              ...(item.noteId ? [item.noteId] : []),
            ])),
            ...item,
          }))
        }

        if (version < 3) {
          state.showSidebarCounts = true
          state.aiFolders = (state.aiFolders || []).map((folder) => ({
            parentId: null,
            icon: null,
            ...folder,
          }))
          state.organizedItems = (state.organizedItems || []).map((item) => ({
            parentItemId: null,
            dueDate: null,
            ...item,
          }))
        }

        if (version < 4) {
          const now = Date.now()
          const items = []

          for (const note of (state.notes || [])) {
            items.push(normalizeItem({
              id: note.id,
              title: note.title || '',
              body: note.body || '',
              type: 'note',
              status: 'open',
              folderId: note.folderId || null,
              workspace: note.workspace || 'personal',
              createdBy: 'user',
              userEdited: false,
              linkedNoteIds: [],
              sourceLinks: [],
              sourceRange: null,
              sourceSnippet: null,
              priority: 'normal',
              tags: [],
              dueDate: null,
              parentItemId: null,
              createdAt: note.createdAt || now,
              updatedAt: note.updatedAt || now,
              archived: note.archived || false,
              archivedAt: note.archivedAt || null,
              history: [],
            }))
          }

          for (const organizedItem of (state.organizedItems || [])) {
            const linkedNoteIds = Array.from(new Set([
              ...(organizedItem.linkedNoteIds || []),
              ...(organizedItem.noteId ? [organizedItem.noteId] : []),
            ]))

            items.push(normalizeItem({
              id: organizedItem.id,
              title: organizedItem.organizedContent || '',
              body: organizedItem.body || '',
              type: organizedItem.type || 'todo',
              status: organizedItem.status || 'open',
              folderId: organizedItem.folderId || null,
              workspace: null,
              createdBy: organizedItem.createdBy || 'ai',
              userEdited: organizedItem.userEdited || false,
              linkedNoteIds,
              sourceRange: organizedItem.sourceRange || null,
              sourceSnippet: organizedItem.sourceSnippet || null,
              priority: organizedItem.priority || 'normal',
              tags: organizedItem.tags || [],
              dueDate: organizedItem.dueDate || null,
              parentItemId: organizedItem.parentItemId || null,
              createdAt: organizedItem.createdAt || now,
              updatedAt: organizedItem.updatedAt || now,
              archived: false,
              archivedAt: null,
              history: [],
            }))

            for (const subtask of (organizedItem.subtasks || [])) {
              items.push(normalizeItem({
                id: subtask.id,
                title: subtask.content || '',
                body: '',
                type: 'todo',
                status: subtask.done ? 'done' : 'open',
                folderId: organizedItem.folderId || null,
                workspace: null,
                createdBy: 'user',
                userEdited: false,
                linkedNoteIds: [],
                sourceLinks: [],
                sourceRange: null,
                sourceSnippet: null,
                priority: 'normal',
                tags: [],
                dueDate: null,
                parentItemId: organizedItem.id,
                createdAt: organizedItem.createdAt || now,
                updatedAt: organizedItem.updatedAt || now,
                archived: false,
                archivedAt: null,
                history: [],
              }))
            }
          }

          state.items = items
          state.activeItemId = state.activeNoteId || state.activeItemId || null
          delete state.notes
          delete state.organizedItems
          delete state.activeNoteId
        }

        if (version < 5) {
          state.items = (state.items || []).map((item) => normalizeItem({
            ...item,
            messy: item.messy !== undefined ? item.messy : (item.createdBy === 'user' && !item.folderId),
          }))
        }

        if (version < 6) {
          state.items = (state.items || []).map((item) => normalizeItem({
            ...item,
            history: item.history || [],
            sourceLinks: item.sourceLinks || [],
          }))
          state.workspaces = Array.isArray(state.workspaces) && state.workspaces.length > 0
            ? state.workspaces
            : DEFAULT_WORKSPACES
          state.activeTag = state.activeTag || null
          state.listSortBy = state.listSortBy || 'date'
          state.focusMode = false
          state.previewMode = false
        }

        if (version < 7) {
          state.aiFolders = (state.aiFolders || []).map((folder) => ({
            ...folder,
            paraType: normalizeParaType(folder.paraType),
          }))
        }

        if (version < 8 && shouldRestoreWorkspace(state)) {
          restoreWorkspaceFromSnapshot(state)
        }

        return state
      },
      partialize: (state) => ({
        items: state.items,
        aiFolders: state.aiFolders,
        apiKey: state.apiKey,
        themeMode: state.themeMode,
        showSidebarCounts: state.showSidebarCounts,
        activeItemId: state.activeItemId,
        activeView: state.activeView,
        activeFolderId: state.activeFolderId,
        sidebarCollapsed: state.sidebarCollapsed,
        activeWorkspace: state.activeWorkspace,
        workspaces: state.workspaces,
        activeTag: state.activeTag,
        listViewMode: state.listViewMode,
        listSortBy: state.listSortBy,
        quickAddType: state.quickAddType,
        hasSeenFirstRun: state.hasSeenFirstRun,
        focusMode: state.focusMode,
        previewMode: state.previewMode,
      }),
    }
  )
)

export default useStore
