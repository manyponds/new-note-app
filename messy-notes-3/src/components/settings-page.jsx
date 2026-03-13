import { Monitor, Moon, Sun } from 'lucide-react'
import useStore from '../store'

export function SettingsPage() {
  const apiKey = useStore((s) => s.apiKey)
  const setApiKey = useStore((s) => s.setApiKey)
  const themeMode = useStore((s) => s.themeMode)
  const setThemeMode = useStore((s) => s.setThemeMode)
  const showSidebarCounts = useStore((s) => s.showSidebarCounts)
  const setShowSidebarCounts = useStore((s) => s.setShowSidebarCounts)

  return (
    <div className="settings-page">
      <h2>Settings</h2>

      <div className="settings-section">
        <h3>Appearance</h3>
        <div className="settings-row">
          <div className="settings-row-info">
            <span className="settings-row-label">Theme</span>
          </div>
          <div className="theme-selector">
            {[
              { mode: 'system', icon: Monitor, label: 'System' },
              { mode: 'light', icon: Sun, label: 'Light' },
              { mode: 'dark', icon: Moon, label: 'Dark' },
            ].map((option) => (
              <button
                key={option.mode}
                className={`theme-option${themeMode === option.mode ? ' active' : ''}`}
                onClick={() => setThemeMode(option.mode)}
              >
                <option.icon style={{ width: 12, height: 12, marginRight: 4, verticalAlign: -1 }} />
                {option.label}
              </button>
            ))}
          </div>
        </div>
        <div className="settings-row">
          <div className="settings-row-info">
            <span className="settings-row-label">Show sidebar counts</span>
            <span className="settings-row-desc">Display item counts next to sidebar entries</span>
          </div>
          <button
            className={`toggle${showSidebarCounts ? ' active' : ''}`}
            onClick={() => setShowSidebarCounts(!showSidebarCounts)}
          />
        </div>
      </div>

      <div className="settings-section">
        <h3>AI Integration</h3>
        <p className="hint">
          Your API key is stored locally and never sent to any server except Anthropic&apos;s API.
        </p>
        <input
          className="settings-input"
          type="password"
          placeholder="sk-ant-..."
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
        />
      </div>

      <div className="settings-section">
        <h3>Keyboard Shortcuts</h3>
        {[
          ['New item', 'Cmd+N'],
          ['Search / Command palette', 'Cmd+K'],
          ['Toggle sidebar', 'Cmd+/'],
          ['Toggle theme', 'Cmd+Shift+L'],
          ['Archive note', 'Cmd+Backspace'],
        ].map(([label, key]) => (
          <div key={label} className="settings-row">
            <span className="settings-row-label">{label}</span>
            <span style={{ fontSize: 12, color: 'var(--text-tertiary)', fontFamily: 'var(--font-mono)' }}>{key}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
