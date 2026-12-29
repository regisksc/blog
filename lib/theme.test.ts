import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import {
  applySiteTheme,
  MODE_STORAGE_KEY,
  readStoredTheme,
  THEME_STORAGE_KEY,
} from "./theme"

function createMemoryStorage(): Storage {
  const store = new Map<string, string>()
  return {
    get length() {
      return store.size
    },
    clear() {
      store.clear()
    },
    getItem(key: string) {
      return store.has(key) ? store.get(key)! : null
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null
    },
    removeItem(key: string) {
      store.delete(key)
    },
    setItem(key: string, value: string) {
      store.set(key, String(value))
    },
  }
}

describe("theme persistence", () => {
  beforeEach(() => {
    vi.stubGlobal("localStorage", createMemoryStorage())
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    document.documentElement.className = ""
  })

  it("defaults to green dark when storage is empty", () => {
    expect(readStoredTheme()).toEqual({ theme: "green", isDark: true })
  })

  it("reads valid stored theme and mode", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "amber")
    localStorage.setItem(MODE_STORAGE_KEY, "light")
    expect(readStoredTheme()).toEqual({ theme: "amber", isDark: false })
  })

  it("falls back when stored values are invalid", () => {
    localStorage.setItem(THEME_STORAGE_KEY, "neon")
    localStorage.setItem(MODE_STORAGE_KEY, "sepia")
    expect(readStoredTheme()).toEqual({ theme: "green", isDark: true })
  })

  it("applies classes on <html> and writes to localStorage", () => {
    document.documentElement.classList.add("theme-green", "dark")
    applySiteTheme("cyan", false)

    expect(document.documentElement.classList.contains("theme-cyan")).toBe(true)
    expect(document.documentElement.classList.contains("theme-green")).toBe(false)
    expect(document.documentElement.classList.contains("light")).toBe(true)
    expect(document.documentElement.classList.contains("dark")).toBe(false)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe("cyan")
    expect(localStorage.getItem(MODE_STORAGE_KEY)).toBe("light")
  })

  it("swallows localStorage errors safely", () => {
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked")
      },
      setItem: () => {
        throw new Error("blocked")
      },
    })

    expect(readStoredTheme()).toEqual({ theme: "green", isDark: true })
    expect(() => applySiteTheme("rose", true)).not.toThrow()
    expect(document.documentElement.classList.contains("theme-rose")).toBe(true)
  })
})
