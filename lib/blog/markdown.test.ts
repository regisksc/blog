import { describe, expect, it } from "vitest"
import { renderMarkdown } from "./markdown"

// Shiki's first highlighter init is slow (bundled langs); the default 5s
// timeout is too tight when this file runs in parallel with other suites.
const SHIKI_TIMEOUT = 20_000

describe("renderMarkdown", () => {
  it(
    "renders markdown to HTML",
    async () => {
      const { html } = await renderMarkdown("## Hello\n\nsome **bold** text")
      expect(html).toContain("<h2")
      expect(html).toContain("<strong>bold</strong>")
    },
    SHIKI_TIMEOUT
  )

  it(
    "supports GFM tables and task lists",
    async () => {
      const { html } = await renderMarkdown(`| a | b |\n|---|---|\n| 1 | 2 |`)
      expect(html).toContain("<table>")
      expect(html).toContain("<th")
    },
    SHIKI_TIMEOUT
  )

  it(
    "collects a TOC from headings",
    async () => {
      const { toc } = await renderMarkdown("# top\n\n## Alpha\n\n### Beta\n\n## Gamma")
      expect(toc.map((t) => t.text)).toEqual(["Alpha", "Beta", "Gamma"])
      expect(toc.map((t) => t.level)).toEqual([2, 3, 2])
      expect(toc.every((t) => t.id.length > 0)).toBe(true)
    },
    SHIKI_TIMEOUT
  )

  it(
    "highlights code with shiki and adds language classes",
    async () => {
      const { html } = await renderMarkdown("```ts\nconst x: number = 1\n```")
      expect(html).toContain('class="shiki')
      expect(html).toContain("language-ts")
    },
    SHIKI_TIMEOUT
  )
})