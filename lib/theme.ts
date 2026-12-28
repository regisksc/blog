import { THEMES, type Theme } from "@/lib/types"

export const THEME_STORAGE_KEY = "portfolio:theme"
export const MODE_STORAGE_KEY = "portfolio:mode"

const DEFAULT_THEME: Theme = "green"
const DEFAULT_IS_DARK = true

const THEME_CLASSES = THEMES.map((t) => `theme-${t}`)

function isValidTheme(value: string | null): value is Theme {
  return value !== null && (THEMES as readonly string[]).includes(value)
}

/**
 * Reads the persisted theme hue and light/dark mode from localStorage.
 * Always falls back to green/dark if unavailable or invalid.
 */
export function readStoredTheme(): { theme: Theme; isDark: boolean } {
  if (typeof window === "undefined") {
    return { theme: DEFAULT_THEME, isDark: DEFAULT_IS_DARK }
  }
  try {
    const rawTheme = window.localStorage.getItem(THEME_STORAGE_KEY)
    const rawMode = window.localStorage.getItem(MODE_STORAGE_KEY)
    const theme = isValidTheme(rawTheme) ? rawTheme : DEFAULT_THEME
    const isDark =
      rawMode === "light" ? false : rawMode === "dark" ? true : DEFAULT_IS_DARK
    return { theme, isDark }
  } catch {
    return { theme: DEFAULT_THEME, isDark: DEFAULT_IS_DARK }
  }
}

/**
 * Applies theme hue and light/dark mode classes to <html> and persists them
 * to localStorage so portfolio and blog stay visually synced across routes.
 */
export function applySiteTheme(theme: Theme, isDark: boolean): void {
  if (typeof document !== "undefined") {
    const html = document.documentElement
    html.classList.remove(...THEME_CLASSES, "dark", "light")
    html.classList.add(`theme-${theme}`, isDark ? "dark" : "light")
  }
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme)
      window.localStorage.setItem(MODE_STORAGE_KEY, isDark ? "dark" : "light")
    } catch {
      // Ignore storage errors (private mode / quota).
    }
  }
}
