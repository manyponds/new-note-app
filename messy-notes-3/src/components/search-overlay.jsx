import { Command } from 'cmdk'
import { FileText, FolderOpen, Hash } from 'lucide-react'
import useStore from '../store'
import { getWorkspaceFolders, getWorkspaceItems, stripHtml } from '../lib/app-helpers'

export function SearchOverlay({ open, onClose }) {
  const items = useStore((s) => s.items)
  const aiFolders = useStore((s) => s.aiFolders)
  const activeWorkspace = useStore((s) => s.activeWorkspace)
  const setActiveItem = useStore((s) => s.setActiveItem)
  const setActiveView = useStore((s) => s.setActiveView)
  const setActiveFolder = useStore((s) => s.setActiveFolder)

  if (!open) return null

  const workspaceItems = getWorkspaceItems(items, aiFolders, activeWorkspace)
  const workspaceFolders = getWorkspaceFolders(aiFolders, activeWorkspace)

  return (
    <div className="command-backdrop" onClick={onClose}>
      <div className="command-dialog search-overlay" onClick={(event) => event.stopPropagation()}>
        <Command>
          <Command.Input placeholder="Search notes, todos, tags, folders..." autoFocus />
          <Command.List>
            <Command.Empty>Nothing found.</Command.Empty>

            {workspaceItems.length > 0 && (
              <Command.Group heading="Items">
                {workspaceItems.slice(0, 60).map((item) => (
                  <Command.Item
                    key={item.id}
                    value={`${item.title} ${stripHtml(item.body)} ${(item.tags || []).join(' ')}`}
                    onSelect={() => {
                      setActiveItem(item.id)
                      if (item.folderId) setActiveFolder(item.folderId)
                      else setActiveView(item.messy ? 'notes' : 'all')
                      onClose()
                    }}
                  >
                    <FileText className="icon" />
                    <span>{item.title || 'Untitled'}</span>
                    {(item.tags || []).length > 0 && (
                      <span className="search-overlay-meta">
                        <Hash style={{ width: 12, height: 12 }} />
                        {item.tags.join(', ')}
                      </span>
                    )}
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {workspaceFolders.length > 0 && (
              <Command.Group heading="Folders">
                {workspaceFolders.map((folder) => (
                  <Command.Item
                    key={folder.id}
                    value={`${folder.name} ${folder.icon || ''}`}
                    onSelect={() => {
                      setActiveFolder(folder.id)
                      onClose()
                    }}
                  >
                    <FolderOpen className="icon" />
                    <span>{folder.name}</span>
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
