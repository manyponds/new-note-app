import { useEffect, useState } from 'react'
import { Panel, Group as PanelGroup, Separator as PanelResizeHandle } from 'react-resizable-panels'
import { Toaster, toast } from 'sonner'
import { tinykeys } from 'tinykeys'
import useStore from './store'
import { useFirstRun, useTheme } from './hooks/useAppSetup'
import { CommandPalette } from './components/command-palette'
import { Editor } from './components/editor-pane'
import { AllTodosView, FolderView, NoteList, TagsView, TodayFocus, UnorganizedView } from './components/list-views'
import { SearchOverlay } from './components/search-overlay'
import { SettingsPage } from './components/settings-page'
import { DetailEmptyState, MoveToFolderPicker, WorkspacePills } from './components/shared-ui'
import { Sidebar } from './components/sidebar'

export default function App() {
  useTheme()
  useFirstRun()

  const [cmdOpen, setCmdOpen] = useState(false)
  const [movePickerOpen, setMovePickerOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)

  const activeView = useStore((s) => s.activeView)
  const sidebarCollapsed = useStore((s) => s.sidebarCollapsed)
  const focusMode = useStore((s) => s.focusMode)
  const toggleSidebar = useStore((s) => s.toggleSidebar)
  const createItem = useStore((s) => s.createItem)
  const activeItemId = useStore((s) => s.activeItemId)
  const archiveItem = useStore((s) => s.archiveItem)
  const setThemeMode = useStore((s) => s.setThemeMode)
  const toggleFocusMode = useStore((s) => s.toggleFocusMode)
  const togglePreviewMode = useStore((s) => s.togglePreviewMode)

  useEffect(() => {
    const unsub = tinykeys(window, {
      '$mod+n': (e) => {
        e.preventDefault()
        createItem()
        toast('New item created')
      },
      '$mod+k': (e) => {
        e.preventDefault()
        setCmdOpen((value) => !value)
      },
      '$mod+/': (e) => {
        e.preventDefault()
        toggleSidebar()
      },
      '$mod+Shift+l': (e) => {
        e.preventDefault()
        const modes = ['system', 'light', 'dark']
        const current = useStore.getState().themeMode
        const next = modes[(modes.indexOf(current) + 1) % modes.length]
        setThemeMode(next)
        toast(`Theme: ${next}`)
      },
      '$mod+Shift+m': (e) => {
        e.preventDefault()
        if (activeItemId) {
          setMovePickerOpen((v) => !v)
        }
      },
      '$mod+Shift+f': (e) => {
        e.preventDefault()
        setSearchOpen((value) => !value)
      },
      '$mod+d': (e) => {
        e.preventDefault()
        toggleFocusMode()
      },
      '$mod+p': (e) => {
        e.preventDefault()
        togglePreviewMode()
      },
      '$mod+Backspace': (e) => {
        if (activeItemId && activeView === 'notes') {
          e.preventDefault()
          archiveItem(activeItemId)
          toast('Item archived')
        }
      },
      Escape: () => {
        setCmdOpen(false)
        setMovePickerOpen(false)
        setSearchOpen(false)
      },
    })

    return unsub
  }, [activeItemId, activeView, archiveItem, createItem, setThemeMode, toggleFocusMode, togglePreviewMode, toggleSidebar])

  const showNoteList = activeView !== 'settings' && !focusMode

  const renderListPane = () => {
    if (activeView === 'folder') return <FolderView />
    if (activeView === 'today') return <TodayFocus />
    if (activeView === 'unorganized') return <UnorganizedView />
    if (activeView === 'allTodos') return <AllTodosView />
    if (activeView === 'tags') return <TagsView />
    if (activeView === 'all') return <NoteList scope="all" />
    return <NoteList scope="messy" />
  }

  const renderDetail = () => {
    if (activeView === 'settings') return <SettingsPage />
    if (activeItemId) return <Editor key={activeItemId} />
    if (activeView === 'notes') {
      return <DetailEmptyState title="Pick a messy item" hint="Messy Notes is the view for items that are still marked messy." />
    }
    if (activeView === 'all') {
      return <DetailEmptyState title="Pick a note or item" hint="All mixes notes and organized items across the workspace." />
    }
    if (activeView === 'folder') {
      return <DetailEmptyState title="Select an item" hint="Folder contents show up here when you click them." />
    }
    if (activeView === 'today' || activeView === 'unorganized' || activeView === 'allTodos' || activeView === 'tags') {
      return <DetailEmptyState title="Pick an item" hint="The right pane shows the selected item in full detail." />
    }
    return <DetailEmptyState title="Pick a note" hint="The right pane is your editor when an item is selected." />
  }

  return (
    <div className={`app${focusMode ? ' app-focus-mode' : ''}`}>
      {!focusMode && (
        <div className="topbar">
          <WorkspacePills />
        </div>
      )}

      <PanelGroup id="canvas-layout">
        {!focusMode && !sidebarCollapsed && (
          <>
            <Panel defaultSize={220} minSize={180} maxSize={320}>
              <Sidebar />
            </Panel>
            <PanelResizeHandle />
          </>
        )}

        {showNoteList && (
          <>
            <Panel defaultSize={280} minSize={220} maxSize={400}>
              {renderListPane()}
            </Panel>
            <PanelResizeHandle />
          </>
        )}

        <Panel minSize={300}>
          {renderDetail()}
        </Panel>
      </PanelGroup>

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      {movePickerOpen && <MoveToFolderPicker onClose={() => setMovePickerOpen(false)} />}
      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />

      <Toaster
        position="bottom-center"
        toastOptions={{
          style: {
            background: 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            border: 'none',
            boxShadow: 'var(--shadow-md)',
            fontSize: 13,
            fontFamily: 'var(--font-sans)',
          },
        }}
      />
    </div>
  )
}
