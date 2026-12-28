import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { compilePost } from "./mdx"

// Shiki's first highlighter init is slow (bundled langs); the default 5s
// timeout is too tight when this file runs in parallel with other suites.
const SHIKI_TIMEOUT = 20_000

describe("compilePost", () => {
  it(
    "compiles markdown to an MDX Content component",
    async () => {
      const { Content } = await compilePost("## Hello\n\nsome **bold** text", "md")
      const html = renderToStaticMarkup(createElement(Content))
      expect(html).toContain("<h2")
      expect(html).toContain("<strong>bold</strong>")
    },
    SHIKI_TIMEOUT
  )

  it(
    "supports GFM tables in md format",
    async () => {
      const { Content } = await compilePost(`| a | b |\n|---|---|\n| 1 | 2 |`, "md")
      const html = renderToStaticMarkup(createElement(Content))
      expect(html).toContain("<table>")
      expect(html).toContain("<th")
    },
    SHIKI_TIMEOUT
  )

  it(
    "collects a TOC from headings",
    async () => {
      const { toc } = await compilePost("# top\n\n## Alpha\n\n### Beta\n\n## Gamma", "md")
      expect(toc.map((t) => t.text)).toEqual(["Alpha", "Beta", "Gamma"])
      expect(toc.map((t) => t.level)).toEqual([2, 3, 2])
      expect(toc.every((t) => t.id.length > 0)).toBe(true)
    },
    SHIKI_TIMEOUT
  )

  it(
    "highlights code with shiki and adds language classes",
    async () => {
      const { Content } = await compilePost("```ts\nconst x: number = 1\n```", "md")
      const html = renderToStaticMarkup(createElement(Content))
      expect(html).toContain('class="shiki')
      expect(html).toContain("language-ts")
    },
    SHIKI_TIMEOUT
  )

  it(
    "compiles mdx format with custom components",
    async () => {
      const { Content, toc } = await compilePost(
        "## MDX Section\n\n<Callout label=\"note\">Hello MDX</Callout>",
        "mdx"
      )
      const html = renderToStaticMarkup(
        createElement(Content, {
          components: {
            Callout: ({ label, children }: { label: string; children: React.ReactNode }) =>
              createElement("aside", { "data-label": label }, children),
          },
        })
      )
      expect(toc.map((t) => t.text)).toEqual(["MDX Section"])
      expect(html).toContain('data-label="note"')
      expect(html).toContain("Hello MDX")
    },
    SHIKI_TIMEOUT
  )

  it(
    "compiles fenced mermaid blocks to <Diagram> in both mdx and md without running shiki",
    async () => {
      const source = "```mermaid\ngraph TD\n  A-->B\n```"
      for (const format of ["mdx", "md"] as const) {
        const { Content } = await compilePost(source, format)
        const html = renderToStaticMarkup(
          createElement(Content, {
            components: {
              Diagram: ({ chart }: { chart: string }) =>
                createElement("div", { "data-diagram-chart": chart }),
            },
          })
        )
        expect(html).toContain("data-diagram-chart=")
        expect(html).toContain("graph TD")
        expect(html).not.toContain('class="shiki')
        expect(html).not.toContain("language-mermaid")
      }
    },
    SHIKI_TIMEOUT
  )

  it(
    "collects full TOC text from headings with inline formatting",
    async () => {
      const { toc } = await compilePost("## Using `useId()` and **CSS**", "md")
      expect(toc.map((t) => t.text)).toEqual(["Using useId() and CSS"])
      expect(toc[0]?.id.length).toBeGreaterThan(0)
    },
    SHIKI_TIMEOUT
  )

  it(
    "adds noreferrer and noopener rel tokens to http and https links",
    async () => {
      for (const format of ["md", "mdx"] as const) {
        const { Content } = await compilePost("[ext](https://example.com)", format)
        const html = renderToStaticMarkup(createElement(Content))
        const relMatch = html.match(/rel="([^"]*)"/)
        expect(relMatch).not.toBeNull()
        const tokens = relMatch![1].split(/\s+/)
        expect(tokens).toContain("noreferrer")
        expect(tokens).toContain("noopener")
      }
    },
    SHIKI_TIMEOUT
  )

  it(
    "preserves relative, anchor, and mailto link hrefs",
    async () => {
      const { Content } = await compilePost(
        "[rel](/blog/hello-blog) [anchor](#section) [mail](mailto:test@example.com)",
        "md"
      )
      const html = renderToStaticMarkup(createElement(Content))
      expect(html).toContain('href="/blog/hello-blog"')
      expect(html).toContain('href="#section"')
      expect(html).toContain('href="mailto:test@example.com"')
    },
    SHIKI_TIMEOUT
  )

  it(
    "adds noreferrer and noopener rel tokens to protocol-relative links",
    async () => {
      const { Content } = await compilePost("[proto](//example.com/path)", "md")
      const html = renderToStaticMarkup(createElement(Content))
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
      const { Content } = await compilePost(
        "[xss](javascript:alert(1)) [data](data:text/html,hi) [mixed](  JaVaScRiPt:alert(1))",
        "mdx"
      )
      const html = renderToStaticMarkup(createElement(Content))
      expect(html).not.toContain("href=")
      expect(html).toContain(">xss</a>")
      expect(html).toContain(">data</a>")
      expect(html).toContain(">mixed</a>")
    },
    SHIKI_TIMEOUT
  )

  it(
    "caches compiled results per format and source",
    async () => {
      const first = await compilePost("## Cached\n\nhello", "md")
      const second = await compilePost("## Cached\n\nhello", "md")
      expect(second).toBe(first)
    },
    SHIKI_TIMEOUT
  )
})
