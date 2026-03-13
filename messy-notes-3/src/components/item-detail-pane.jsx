import { FileText, FolderOpen, Trash2 } from 'lucide-react'
import useStore from '../store'

export function ItemDetailPane() {
  const activeItemId = useStore((s) => s.activeItemId)
  const organizedItems = useStore((s) => s.organizedItems)
  const aiFolders = useStore((s) => s.aiFolders)
  const updateOrganizedItem = useStore((s) => s.updateOrganizedItem)
  const toggleItemType = useStore((s) => s.toggleItemType)
  const deleteItem = useStore((s) => s.deleteItem)
  const setActiveFolder = useStore((s) => s.setActiveFolder)

  const item = organizedItems.find((entry) => entry.id === activeItemId)

  if (!item) {
    return (
      <div className="editor-pane">
        <div className="editor-paper">
          <div className="empty-state">
            <FileText className="icon" />
            <h3>No item selected</h3>
            <p>Select an item to edit it</p>
          </div>
        </div>
      </div>
    )
  }

  const folder = item.folderId ? aiFolders.find((entry) => entry.id === item.folderId) : null

  return (
    <div className="editor-pane">
      <div className="editor-paper">
      <div className="editor-header">
        <div className="editor-header-top">
          <div className="editor-location">
            <span className="editor-location-label">{folder ? folder.name : 'Unorganized'}</span>
          </div>
          <div style={{ display: 'flex', gap: 4 }}>
            {folder && (
              <button className="icon-btn" onClick={() => setActiveFolder(folder.id)} title="Open folder">
                <FolderOpen style={{ width: 14, height: 14 }} />
              </button>
            )}
            <button className="icon-btn" onClick={() => deleteItem(item.id)} title="Delete" style={{ color: '#FF453A' }}>
              <Trash2 style={{ width: 14, height: 14 }} />
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
          <button
            className="quick-add-type-toggle detail"
            onClick={() => toggleItemType(item.id)}
            title={item.type === 'note' ? 'Note — click to convert to todo' : 'Todo — click to convert to note'}
            style={{ marginTop: 6 }}
          >
            {item.type !== 'note' ? (
              <div className="round-check-placeholder" />
            ) : (
              <FileText size={16} style={{ color: 'var(--text-tertiary)' }} />
            )}
          </button>
          <input
            className="editor-title"
            type="text"
            value={item.organizedContent}
            onChange={(e) => updateOrganizedItem(item.id, { organizedContent: e.target.value })}
            placeholder="Untitled"
          />
        </div>
      </div>
      </div>
    </div>
  )
}
