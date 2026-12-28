import { THEMES, type Theme } from "@/lib/types"

export const ZOOM_STEPS = [85, 92, 100, 110, 120, 135] as const
export const DEFAULT_ZOOM = 100
export const MIN_ZOOM = 85
export const MAX_ZOOM = 135

export function clampZoom(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_ZOOM
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, Math.round(value)))
}

export function stepZoom(current: number, dir: "in" | "out"): number {
  if (dir === "in") {
    const next = ZOOM_STEPS.find((step) => step > current)
    return next ?? MAX_ZOOM
  }
  const prev = [...ZOOM_STEPS].reverse().find((step) => step < current)
  return prev ?? MIN_ZOOM
}

export type BlogCommandAction =
  | { type: "zoom"; mode: "in" | "out" | "reset" }
  | { type: "zoom"; mode: "set"; percent: number }
  | { type: "quit" }
  | { type: "read" }
  | { type: "list" }
  | { type: "home" }
  | { type: "open"; query: string }
  | { type: "next" }
  | { type: "prev" }
  | { type: "theme"; theme: Theme }
  | { type: "mode"; isDark: boolean }
  | { type: "help" }
  | { type: "error"; message: string }

/**
 * Parses a vim-style blog command from the interactive `:` command bar.
 * Accepts an optional leading `:` and ignores surrounding whitespace.
 */
export function parseBlogCommand(raw: string): BlogCommandAction {
  const cleaned = raw.trim().replace(/^:+/, "").trim()
  if (!cleaned) {
    return { type: "error", message: "empty command — try :help" }
  }

  const lower = cleaned.toLowerCase()
  const parts = cleaned.split(/\s+/)
  const cmd = parts[0].toLowerCase()
  const rest = parts.slice(1).join(" ").trim()

  if (cmd === "q" || cmd === "quit" || cmd === "close") {
    return { type: "quit" }
  }
  if (cmd === "read" || cmd === "full") {
    return { type: "read" }
  }
  if (cmd === "list" || cmd === "index" || cmd === "ls") {
    return { type: "list" }
  }
  if (cmd === "home" || cmd === "portfolio" || lower === "cd ~" || lower === "cd /") {
    return { type: "home" }
  }
  if (cmd === "n" || cmd === "next") {
    return { type: "next" }
  }
  if (cmd === "p" || cmd === "prev") {
    return { type: "prev" }
  }
  if (cmd === "help" || cmd === "man" || cmd === "?") {
    return { type: "help" }
  }
  if (cmd === "light" || cmd === "day") {
    return { type: "mode", isDark: false }
  }
  if (cmd === "dark" || cmd === "night") {
    return { type: "mode", isDark: true }
  }

  // Zoom shorthands.
  if (cmd === "z+" || cmd === "zoom+") {
    return { type: "zoom", mode: "in" }
  }
  if (cmd === "z-" || cmd === "zoom-") {
    return { type: "zoom", mode: "out" }
  }
  if (cmd === "z0" || cmd === "zoom0") {
    return { type: "zoom", mode: "reset" }
  }
  if (cmd === "zoom") {
    const arg = rest.toLowerCase()
    if (!arg || arg === "0" || arg === "reset") {
      return { type: "zoom", mode: "reset" }
    }
    if (arg === "+" || arg === "in") {
      return { type: "zoom", mode: "in" }
    }
    if (arg === "-" || arg === "out") {
      return { type: "zoom", mode: "out" }
    }
    const numMatch = /^(\d{2,3})%?$/.exec(arg)
    if (numMatch) {
      const value = Number(numMatch[1])
      return { type: "zoom", mode: "set", percent: clampZoom(value) }
    }
    return {
      type: "error",
      message: `usage: zoom + | - | 0 | <${MIN_ZOOM}–${MAX_ZOOM}>`,
    }
  }

  if (cmd === "open" || cmd === "e" || cmd === "edit") {
    if (!rest) {
      return { type: "error", message: `usage: ${cmd} <slug>` }
    }
    return { type: "open", query: rest }
  }

  if (cmd === "theme") {
    const arg = rest.toLowerCase() as Theme
    if ((THEMES as readonly string[]).includes(arg)) {
      return { type: "theme", theme: arg }
    }
    return {
      type: "error",
      message: `themes: ${THEMES.join(", ")}`,
    }
  }

  return { type: "error", message: `unknown command: ${cmd} (try :help)` }
}
