import { Command } from 'cmdk'
import { FolderOpen, Plus, Settings, StickyNote, LayoutList, ListChecks, Star, Sun, FileText } from 'lucide-react'
import { toast } from 'sonner'
import useStore from '../store'
import { getWorkspaceFolders } from '../lib/app-helpers'

export function CommandPalette({ open, onClose }) {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setActiveView = useStore((s) => s.setActiveView)
  const setActiveFolder = useStore((s) => s.setActiveFolder)
  const createItem = useStore((s) => s.createItem)
  const themeMode = useStore((s) => s.themeMode)
  const setThemeMode = useStore((s) => s.setThemeMode)
  const activeItemId = useStore((s) => s.activeItemId)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const moveItemToFolder = useStore((s) => s.moveItemToFolder)

  if (!open) return null

  const activeItem = items.find((i) => i.id === activeItemId)
  const wsFolders = getWorkspaceFolders(aiFolders, activeWorkspace)

  const goToItem = (item) => {
    setActiveItem(item.id)
    setActiveView(item.folderId ? 'all' : 'notes')
    onClose()
  }

  const goToFolder = (id) => {
    setActiveFolder(id)
    onClose()
  }

  return (
    <div className="command-backdrop" onClick={onClose}>
      <div className="command-dialog" onClick={(e) => e.stopPropagation()}>
        <Command>
          <Command.Input placeholder="Search notes, commands..." autoFocus />
          <Command.List>
            <Command.Empty>Nothing found.</Command.Empty>

            <Command.Group heading="Actions">
              <Command.Item onSelect={() => { createItem(); onClose() }}>
                <Plus className="icon" />
                New item
                <span className="shortcut"><kbd>Cmd</kbd><kbd>N</kbd></span>
              </Command.Item>
              <Command.Item
                onSelect={() => {
                  const modes = ['system', 'light', 'dark']
                  const next = modes[(modes.indexOf(themeMode) + 1) % modes.length]
                  setThemeMode(next)
                  toast(`Theme: ${next}`)
                  onClose()
                }}
              >
                <Sun className="icon" />
                Toggle theme
                <span className="shortcut"><kbd>Cmd</kbd><kbd>Shift</kbd><kbd>L</kbd></span>
              </Command.Item>
              <Command.Item onSelect={() => { setActiveView('settings'); onClose() }}>
                <Settings className="icon" />
                Settings
              </Command.Item>
            </Command.Group>

            <Command.Group heading="Views">
              <Command.Item onSelect={() => { setActiveView('notes'); onClose() }}>
                <StickyNote className="icon" /> Messy Notes
              </Command.Item>
              <Command.Item onSelect={() => { setActiveView('all'); onClose() }}>
                <LayoutList className="icon" /> All
              </Command.Item>
              <Command.Item onSelect={() => { setActiveView('allTodos'); onClose() }}>
                <ListChecks className="icon" /> All Todos
              </Command.Item>
              <Command.Item onSelect={() => { setActiveView('today'); onClose() }}>
                <Star className="icon" /> Today&apos;s Focus
              </Command.Item>
            </Command.Group>

            {items.filter((i) => !i.archived).length > 0 && (
              <Command.Group heading="Items">
                {items.filter((i) => !i.archived).slice(0, 10).map((item) => (
                  <Command.Item key={item.id} onSelect={() => goToItem(item)}>
                    <FileText className="icon" />
                    {item.title || 'Untitled'}
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {aiFolders.length > 0 && (
              <Command.Group heading="Folders">
                {aiFolders.map((folder) => (
                  <Command.Item key={folder.id} onSelect={() => goToFolder(folder.id)}>
                    <span style={{ fontSize: 14 }}>{folder.icon || '📁'}</span>
                    {folder.name}
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {activeItem && wsFolders.length > 0 && (
              <Command.Group heading="Move to">
                {wsFolders
                  .filter((f) => f.id !== activeItem.folderId)
                  .map((folder) => (
                    <Command.Item
                      key={`move-${folder.id}`}
                      onSelect={() => {
                        moveItemToFolder(activeItemId, folder.id)
                        toast(`Moved to ${folder.name}`)
                        onClose()
                      }}
                    >
                      <FolderOpen className="icon" />
                      Move to {folder.name}
                    </Command.Item>
                  ))}
              </Command.Group>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  )
}
