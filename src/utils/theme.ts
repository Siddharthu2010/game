export type Theme = 'light' | 'dark'

const STORAGE_KEY = 'zd-the…heme'

/** Stored choice wins; otherwise follow the OS preference once at startup. */
export function getStoredTheme(): Theme {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored === 'light' || stored === 'dark') return stored
  } catch {
    // private mode etc. — fall through to the media query
  }
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches) {
    return 'dark'
  }
  return 'light'
}

export function applyTheme(theme: Theme): void {
  document.documentElement.classList.toggle('dark', theme === 'dark')
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // save nothing if storage is unavailable
  }
}

/** Call once before first render so there is no light flash in dark mode. */
export function initTheme(): void {
  applyTheme(getStoredTheme())
}
