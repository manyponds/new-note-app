import { useEffect } from 'react'
import useStore from '../store'

export function useTheme() {
  const themeMode = useStore((s) => s.themeMode)

  useEffect(() => {
    const apply = (mode) => {
      if (mode === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches
        document.documentElement.setAttribute('data-theme', prefersDark ? 'dark' : 'light')
      } else {
        document.documentElement.setAttribute('data-theme', mode)
      }
    }

    apply(themeMode)

    if (themeMode === 'system') {
      const mq = window.matchMedia('(prefers-color-scheme: dark)')
      const handler = () => apply('system')
      mq.addEventListener('change', handler)
      return () => mq.removeEventListener('change', handler)
    }

    return undefined
  }, [themeMode])
}

export function useFirstRun() {
  const hasSeenFirstRun = useStore((s) => s.hasSeenFirstRun)
  const setHasSeenFirstRun = useStore((s) => s.setHasSeenFirstRun)
  const createItem = useStore((s) => s.createItem)
  const items = useStore((s) => s.items)

  useEffect(() => {
    if (!hasSeenFirstRun && items.length === 0) {
      createItem()
      setHasSeenFirstRun()
    }
  }, [createItem, hasSeenFirstRun, items.length, setHasSeenFirstRun])
}
