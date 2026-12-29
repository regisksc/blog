import { describe, expect, it } from "vitest"
import {
  clampZoom,
  DEFAULT_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  parseBlogCommand,
  stepZoom,
} from "./commands"

describe("zoom helpers", () => {
  it("clamps zoom values to bounds", () => {
    expect(clampZoom(40)).toBe(MIN_ZOOM)
    expect(clampZoom(200)).toBe(MAX_ZOOM)
    expect(clampZoom(112.4)).toBe(112)
    expect(clampZoom(Number.NaN)).toBe(DEFAULT_ZOOM)
  })

  it("steps through zoom presets and stops at bounds", () => {
    expect(stepZoom(100, "in")).toBe(110)
    expect(stepZoom(100, "out")).toBe(92)
    expect(stepZoom(135, "in")).toBe(MAX_ZOOM)
    expect(stepZoom(85, "out")).toBe(MIN_ZOOM)
    expect(stepZoom(105, "in")).toBe(110)
    expect(stepZoom(105, "out")).toBe(100)
  })
})

describe("parseBlogCommand", () => {
  it("parses zoom commands and shorthands", () => {
    expect(parseBlogCommand(":zoom +")).toEqual({ type: "zoom", mode: "in" })
    expect(parseBlogCommand("zoom in")).toEqual({ type: "zoom", mode: "in" })
    expect(parseBlogCommand("z+")).toEqual({ type: "zoom", mode: "in" })
    expect(parseBlogCommand(":zoom -")).toEqual({ type: "zoom", mode: "out" })
    expect(parseBlogCommand("zoom out")).toEqual({ type: "zoom", mode: "out" })
    expect(parseBlogCommand("z-")).toEqual({ type: "zoom", mode: "out" })
    expect(parseBlogCommand("zoom 0")).toEqual({ type: "zoom", mode: "reset" })
    expect(parseBlogCommand("zoom reset")).toEqual({ type: "zoom", mode: "reset" })
    expect(parseBlogCommand("z0")).toEqual({ type: "zoom", mode: "reset" })
    expect(parseBlogCommand(":ZOOM 120%")).toEqual({
      type: "zoom",
      mode: "set",
      percent: 120,
    })
    expect(parseBlogCommand("zoom 250")).toEqual({
      type: "zoom",
      mode: "set",
      percent: MAX_ZOOM,
    })
    expect(parseBlogCommand("zoom 50")).toEqual({
      type: "zoom",
      mode: "set",
      percent: MIN_ZOOM,
    })
  })

  it("parses navigation commands and aliases", () => {
    expect(parseBlogCommand(":q")).toEqual({ type: "quit" })
    expect(parseBlogCommand("quit")).toEqual({ type: "quit" })
    expect(parseBlogCommand("close")).toEqual({ type: "quit" })
    expect(parseBlogCommand("read")).toEqual({ type: "read" })
    expect(parseBlogCommand("full")).toEqual({ type: "read" })
    expect(parseBlogCommand("list")).toEqual({ type: "list" })
    expect(parseBlogCommand("index")).toEqual({ type: "list" })
    expect(parseBlogCommand("ls")).toEqual({ type: "list" })
    expect(parseBlogCommand("home")).toEqual({ type: "home" })
    expect(parseBlogCommand("portfolio")).toEqual({ type: "home" })
    expect(parseBlogCommand("cd ~")).toEqual({ type: "home" })
    expect(parseBlogCommand("cd /")).toEqual({ type: "home" })
    expect(parseBlogCommand("n")).toEqual({ type: "next" })
    expect(parseBlogCommand("next")).toEqual({ type: "next" })
    expect(parseBlogCommand("p")).toEqual({ type: "prev" })
    expect(parseBlogCommand("prev")).toEqual({ type: "prev" })
    expect(parseBlogCommand("open hello-blog")).toEqual({
      type: "open",
      query: "hello-blog",
    })
    expect(parseBlogCommand(":e offline")).toEqual({ type: "open", query: "offline" })
  })

  it("parses theme, mode, and help commands", () => {
    expect(parseBlogCommand(":theme amber")).toEqual({ type: "theme", theme: "amber" })
    expect(parseBlogCommand("light")).toEqual({ type: "mode", isDark: false })
    expect(parseBlogCommand("day")).toEqual({ type: "mode", isDark: false })
    expect(parseBlogCommand("dark")).toEqual({ type: "mode", isDark: true })
    expect(parseBlogCommand("night")).toEqual({ type: "mode", isDark: true })
    expect(parseBlogCommand("help")).toEqual({ type: "help" })
    expect(parseBlogCommand("man")).toEqual({ type: "help" })
    expect(parseBlogCommand("?")).toEqual({ type: "help" })
  })

  it("returns clear errors for empty, unknown, or invalid commands", () => {
    expect(parseBlogCommand("  :  ").type).toBe("error")
    expect(parseBlogCommand("zoom nope")).toEqual({
      type: "error",
      message: `usage: zoom + | - | 0 | <${MIN_ZOOM}–${MAX_ZOOM}>`,
    })
    expect(parseBlogCommand("theme neon")).toEqual({
      type: "error",
      message: "themes: green, amber, rose, cyan, violet",
    })
    expect(parseBlogCommand("open")).toEqual({
      type: "error",
      message: "usage: open <slug>",
    })
    expect(parseBlogCommand("foobar").type).toBe("error")
  })
})
