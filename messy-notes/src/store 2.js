import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { immer } from 'zustand/middleware/immer'
import { nanoid } from 'nanoid'

const useStore = create(
  persist(
    immer((set) => ({
      // --- Items (unified: notes + todos, messy + organized) ---
      items: [],
      activeItemId: null,
      noteJumpHighlight: null,
      searchQuery: '',

      createItem: (overrides = {}) => {
        const id = nanoid()
        const now = Date.now()
        set((s) => {
          s.items.unshift({
            id,
            title: '',
            body: '',
            type: s.quickAddType || 'note', // 'note' | 'todo'
            messy: true, // all new items start messy; AI-created items override to false
            status: 'open',
            folderId: null,
            workspace: s.activeWorkspace === 'all' ? 'personal' : s.activeWorkspace,
            createdBy: 'user',
            userEdited: false,
            linkedNoteIds: [],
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
            ...overrides,
          })
          s.activeItemId = id
        })
        return id
      },

      updateItem: (id, updates) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (item) {
            Object.assign(item, updates, { updatedAt: Date.now() })
            if (updates.tags) {
              item.tags = Array.from(new Set(updates.tags.filter(Boolean)))
            }
            if (updates.linkedNoteIds) {
              item.linkedNoteIds = Array.from(new Set(updates.linkedNoteIds.filter(Boolean)))
            }
            if (updates.title !== undefined) {
              item.userEdited = true
            }
          }
        })
      },

      deleteItem: (id) => {
        set((s) => {
          // Unparent children
          s.items.forEach((item) => {
            if (item.parentItemId === id) item.parentItemId = null
          })
          // Remove linked references
          s.items.forEach((item) => {
            if (item.linkedNoteIds?.includes(id)) {
              item.linkedNoteIds = item.linkedNoteIds.filter((nid) => nid !== id)
            }
          })
          s.items = s.items.filter((i) => i.id !== id)
          if (s.activeItemId === id) {
            s.activeItemId = s.items[0]?.id || null
          }
        })
      },

      archiveItem: (id) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (item) {
            item.archived = true
            item.archivedAt = Date.now()
          }
          if (s.activeItemId === id) {
            const next = s.items.find((i) => i.id !== id && !i.archived)
            s.activeItemId = next?.id || null
          }
        })
      },

      unarchiveItem: (id) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (item) {
            item.archived = false
            item.archivedAt = null
          }
        })
      },

      setActiveItem: (id) => set((s) => { s.activeItemId = id }),
      setNoteJumpHighlight: (payload) => set((s) => { s.noteJumpHighlight = payload }),
      setSearchQuery: (q) => set((s) => { s.searchQuery = q }),

      moveItemToFolder: (id, folderId) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (!item) return
          // Organized items must always have a folder
          if (!folderId && !item.messy) return
          item.folderId = folderId || null
          item.updatedAt = Date.now()
          // When moving to a folder, mark as not messy
          if (folderId && item.messy) {
            item.messy = false
          }
          // Cascade: sub-items inherit parent's folder
          s.items.forEach((child) => {
            if (child.parentItemId === id) {
              child.folderId = folderId || null
            }
          })
        })
      },

      moveItemToParent: (id, parentId) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (!item) return
          // Prevent nesting into itself or its own descendants
          if (id === parentId) return
          let ancestor = parentId
          while (ancestor) {
            if (ancestor === id) return
            const p = s.items.find((i) => i.id === ancestor)
            ancestor = p?.parentItemId || null
          }
          const parent = parentId ? s.items.find((i) => i.id === parentId) : null
          item.parentItemId = parentId || null
          item.updatedAt = Date.now()
          // Inherit parent's folder
          if (parent) {
            item.folderId = parent.folderId
            // Cascade folder to children
            s.items.forEach((child) => {
              if (child.parentItemId === id) {
                child.folderId = parent.folderId
              }
            })
          }
        })
      },

      toggleMessy: (id) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (item) item.messy = !item.messy
        })
      },

      createSubItem: (parentId, overrides = {}) => {
        const id = nanoid()
        const now = Date.now()
        set((s) => {
          const parent = s.items.find((i) => i.id === parentId)
          if (!parent) return
          // Find insertion point: after parent and its existing children
          const parentIdx = s.items.indexOf(parent)
          s.items.splice(parentIdx + 1, 0, {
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
            ...overrides,
          })
          s.activeItemId = id
        })
        return id
      },

      toggleItemType: (id) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (item) {
            item.type = item.type === 'todo' ? 'note' : 'todo'
            // Reset done status when converting to note
            if (item.type === 'note') item.status = 'open'
          }
        })
      },

      toggleItemDone: (id) => {
        set((s) => {
          const item = s.items.find((i) => i.id === id)
          if (item && item.type === 'todo') {
            item.status = item.status === 'done' ? 'open' : 'done'
          }
        })
      },

      linkItemToSource: (itemId, sourceId, sourceSnippet = '') => {
        set((s) => {
          const item = s.items.find((i) => i.id === itemId)
          if (!item || !sourceId) return
          const linkedNoteIds = new Set(item.linkedNoteIds || [])
          linkedNoteIds.add(sourceId)
          item.linkedNoteIds = Array.from(linkedNoteIds)
          if (sourceSnippet) item.sourceSnippet = sourceSnippet
        })
      },

      // --- Workspaces ---
      workspaces: ['all', 'personal', 'work', 'side project'],
      activeWorkspace: 'all',

      setActiveWorkspace: (w) => set((s) => { s.activeWorkspace = w }),

      addWorkspace: (name) => {
        set((s) => {
          if (!s.workspaces.includes(name.toLowerCase())) {
            s.workspaces.push(name.toLowerCase())
          }
        })
      },

      // --- Folders (free nesting) ---
      aiFolders: [],
      activeFolderId: null,

      setActiveFolder: (id) => set((s) => {
        s.activeFolderId = id
        s.activeView = 'folder'
      }),

      addAIFolder: (folder) => {
        const id = nanoid()
        set((s) => {
          s.aiFolders.push({
            id,
            workspace: folder.workspace || null,
            parentId: folder.parentId || null,
            icon: folder.icon || null,
            ...folder,
          })
        })
        return id
      },

      addFolder: (name, parentId = null, workspace = null) => {
        const id = nanoid()
        set((s) => {
          s.aiFolders.push({
            id,
            name,
            parentId,
            icon: null,
            manual: true,
            workspace,
          })
        })
        return id
      },

      renameFolder: (id, name) => {
        set((s) => {
          const folder = s.aiFolders.find((f) => f.id === id)
          if (folder) folder.name = name
        })
      },

      updateFolder: (id, updates) => {
        set((s) => {
          const folder = s.aiFolders.find((f) => f.id === id)
          if (folder) Object.assign(folder, updates)
        })
      },

      deleteFolder: (id) => {
        set((s) => {
          const toDelete = new Set([id])
          let changed = true
          while (changed) {
            changed = false
            s.aiFolders.forEach((f) => {
              if (f.parentId && toDelete.has(f.parentId) && !toDelete.has(f.id)) {
                toDelete.add(f.id)
                changed = true
              }
            })
          }
          s.aiFolders = s.aiFolders.filter((f) => !toDelete.has(f.id))
          s.items.forEach((item) => {
            if (toDelete.has(item.folderId)) item.folderId = null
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
      toggleQuickAddType: () => set((s) => { s.quickAddType = s.quickAddType === 'todo' ? 'note' : 'todo' }),
      sidebarCollapsed: false,

      setActiveView: (view) => set((s) => { s.activeView = view }),
      setListViewMode: (mode) => set((s) => { s.listViewMode = mode }),
      toggleSidebar: () => set((s) => { s.sidebarCollapsed = !s.sidebarCollapsed }),

      // --- Folder view ---
      folderSortBy: 'date',
      folderGroupBy: 'none',

      setFolderSortBy: (v) => set((s) => { s.folderSortBy = v }),
      setFolderGroupBy: (v) => set((s) => { s.folderGroupBy = v }),

      // --- Settings ---
      apiKey: '',
      themeMode: 'system',
      showSidebarCounts: true,

      setApiKey: (key) => set((s) => { s.apiKey = key }),
      setThemeMode: (mode) => set((s) => { s.themeMode = mode }),
      setShowSidebarCounts: (v) => set((s) => { s.showSidebarCounts = v }),

      // --- AI Status ---
      isOrganizing: false,
      setIsOrganizing: (v) => set((s) => { s.isOrganizing = v }),

      // --- First run ---
      hasSeenFirstRun: false,
      setHasSeenFirstRun: () => set((s) => { s.hasSeenFirstRun = true }),
    })),
    {
      name: 'canvas-store',
      version: 5,
      migrate: (persistedState, version) => {
        if (!persistedState) return persistedState

        const state = { ...persistedState }

        // v1 → v2 migration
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

        // v2 → v3 migration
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

        // v3 → v4 migration: UNIFY notes[] + organizedItems[] → items[]
        if (version < 4) {
          const now = Date.now()
          const items = []

          // Convert notes → items
          for (const note of (state.notes || [])) {
            items.push({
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
            })
          }

          // Convert organized items → items
          for (const oi of (state.organizedItems || [])) {
            const linkedNoteIds = Array.from(new Set([
              ...(oi.linkedNoteIds || []),
              ...(oi.noteId ? [oi.noteId] : []),
            ]))

            items.push({
              id: oi.id,
              title: oi.organizedContent || '',
              body: oi.body || '',
              type: oi.type || 'todo',
              status: oi.status || 'open',
              folderId: oi.folderId || null,
              workspace: null, // organized items inherit workspace from folder
              createdBy: oi.createdBy || 'ai',
              userEdited: oi.userEdited || false,
              linkedNoteIds,
              sourceRange: oi.sourceRange || null,
              sourceSnippet: oi.sourceSnippet || null,
              priority: oi.priority || 'normal',
              tags: oi.tags || [],
              dueDate: oi.dueDate || null,
              parentItemId: oi.parentItemId || null,
              createdAt: oi.createdAt || now,
              updatedAt: oi.updatedAt || now,
              archived: false,
              archivedAt: null,
            })

            // Convert subtasks into child items
            for (const st of (oi.subtasks || [])) {
              items.push({
                id: st.id,
                title: st.content || '',
                body: '',
                type: 'todo',
                status: st.done ? 'done' : 'open',
                folderId: oi.folderId || null,
                workspace: null,
                createdBy: 'user',
                userEdited: false,
                linkedNoteIds: [],
                sourceRange: null,
                sourceSnippet: null,
                priority: 'normal',
                tags: [],
                dueDate: null,
                parentItemId: oi.id,
                createdAt: oi.createdAt || now,
                updatedAt: oi.updatedAt || now,
                archived: false,
                archivedAt: null,
              })
            }
          }

          state.items = items
          // Map old activeNoteId to activeItemId
          state.activeItemId = state.activeNoteId || state.activeItemId || null
          // Clean up old fields
          delete state.notes
          delete state.organizedItems
          delete state.activeNoteId
        }

        // v4 → v5 migration: Add `messy` flag to all items
        if (version < 5) {
          state.items = (state.items || []).map((item) => ({
            ...item,
            messy: item.messy !== undefined ? item.messy : (item.createdBy === 'user' && !item.folderId),
          }))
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
        listViewMode: state.listViewMode,
        quickAddType: state.quickAddType,
        hasSeenFirstRun: state.hasSeenFirstRun,
      }),
    }
  )
)

export default useStore
