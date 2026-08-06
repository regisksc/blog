import { unified } from "unified"
import remarkParse from "remark-parse"
import remarkGfm from "remark-gfm"
import remarkRehype from "remark-rehype"
import rehypeSlug from "rehype-slug"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
import rehypeStringify from "rehype-stringify"
import rehypeShiki from "@shikijs/rehype"
import { createCssVariablesTheme, type ThemeRegistrationAny } from "shiki"
import type { Root } from "hast"
import type { Plugin } from "unified"
import { visit } from "unist-util-visit"
import type { TocEntry } from "./types"

/**
 * Shiki theme built from the site's CSS tokens. Colors resolve at runtime via
 * `--shiki-*` variables, so code adapts to light/dark + the active theme hue
 * without bundling editor-specific palettes.
 */
const blogTheme = createCssVariablesTheme({
  name: "blog-shiki",
  variablePrefix: "--shiki-",
  fontStyle: true,
}) as ThemeRegistrationAny

/**
 * Collects headings into `vfile.data.toc` during the unified pipeline.
 * `rehype-slug` runs first so ids exist before we visit.
 */
const remarkCollectToc: Plugin<[], Root> = () => {
  return (tree, file) => {
    const toc: TocEntry[] = []
    visit(tree, "element", (node) => {
      if (
        node.tagName === "h2" ||
        node.tagName === "h3" ||
        node.tagName === "h4"
      ) {
        const id =
          (node.properties?.id as string | undefined) ??
          (node.children
            .map((child) => ("value" in child ? child.value : ""))
            .join("") || "")
        toc.push({
          id,
          text: node.children
            .map((child) => ("value" in child ? child.value : ""))
            .join("")
            .trim(),
          level: Number(node.tagName.slice(1)),
        })
      }
    })
    file.data.toc = toc
  }
}

export interface MarkdownResult {
  /** Rendered, sanitized HTML string (shiki-highlighted code). */
  html: string
  toc: TocEntry[]
}

export async function renderMarkdown(markdown: string): Promise<MarkdownResult> {
  const file = await unified()
    .use(remarkParse)
    .use(remarkGfm)
    .use(remarkRehype, { allowDangerousHtml: false })
    .use(rehypeShiki, { theme: blogTheme, addLanguageClass: true })
    .use(rehypeSlug)
    .use(remarkCollectToc)
    .use(rehypeAutolinkHeadings, {
      behavior: "wrap",
      properties: {
        className: ["heading-anchor"],
        "aria-label": "Link to this section",
      },
    })
    .use(rehypeStringify)
    .process(markdown)

  const toc = (file.data.toc as TocEntry[] | undefined) ?? []
  return { html: String(file), toc }
}
