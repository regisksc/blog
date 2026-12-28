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

  it(
    "adds noreferrer and noopener rel tokens to http and https links",
    async () => {
      const { html } = await renderMarkdown("[ext](https://example.com)")
      const relMatch = html.match(/rel="([^"]*)"/)
      expect(relMatch).not.toBeNull()
      const tokens = relMatch![1].split(/\s+/)
      expect(tokens).toContain("noreferrer")
      expect(tokens).toContain("noopener")
    },
    SHIKI_TIMEOUT
  )

  it(
    "preserves relative, anchor, and mailto link hrefs",
    async () => {
      const { html } = await renderMarkdown(
        "[rel](/blog/hello-blog) [anchor](#section) [mail](mailto:test@example.com)"
      )
      expect(html).toContain('href="/blog/hello-blog"')
      expect(html).toContain('href="#section"')
      expect(html).toContain('href="mailto:test@example.com"')
    },
    SHIKI_TIMEOUT
  )

  it(
    "adds noreferrer and noopener rel tokens to protocol-relative links",
    async () => {
      const { html } = await renderMarkdown("[proto](//example.com/path)")
      expect(html).toContain('href="//example.com/path"')
      const relMatch = html.match(/rel="([^"]*)"/)
      expect(relMatch).not.toBeNull()
      const tokens = relMatch![1].split(/\s+/)
      expect(tokens).toContain("noreferrer")
      expect(tokens).toContain("noopener")
    },
    SHIKI_TIMEOUT
  )

  it(
    "strips unsafe link schemes",
    async () => {
      const { html } = await renderMarkdown(
        "[xss](javascript:alert(1)) [data](data:text/html,hi) [mixed](  JaVaScRiPt:alert(1))"
      )
      expect(html).not.toContain("href=")
      expect(html).toContain(">xss</a>")
      expect(html).toContain(">data</a>")
      expect(html).toContain(">mixed</a>")
    },
    SHIKI_TIMEOUT
  )
})