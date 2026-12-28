import { compile, run } from "@mdx-js/mdx"
import rehypeShiki from "@shikijs/rehype"
import type { Root } from "hast"
import type { MDXContent } from "mdx/types"
import * as runtime from "react/jsx-runtime"
import rehypeAutolinkHeadings from "rehype-autolink-headings"
import rehypeSlug from "rehype-slug"
import remarkGfm from "remark-gfm"
import { createCssVariablesTheme, type ThemeRegistrationAny } from "shiki"
import type { Plugin } from "unified"
import { visit } from "unist-util-visit"
import { VFile } from "vfile"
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
function extractNodeText(node: unknown): string {
  if (!node || typeof node !== "object") return ""
  if ("value" in node && typeof (node as { value?: unknown }).value === "string") {
    return (node as { value: string }).value
  }
  if ("children" in node && Array.isArray((node as { children?: unknown[] }).children)) {
    return (node as { children: unknown[] }).children.map(extractNodeText).join("")
  }
  return ""
}

const collectToc: Plugin<[], Root> = () => {
  return (tree, file) => {
    const toc: TocEntry[] = []
    visit(tree, "element", (node) => {
      if (
        node.tagName === "h2" ||
        node.tagName === "h3" ||
        node.tagName === "h4"
      ) {
        const text = extractNodeText(node)
        const id = (node.properties?.id as string | undefined) ?? text
        toc.push({
          id,
          text: text.trim(),
          level: Number(node.tagName.slice(1)),
        })
      }
    })
    file.data.toc = toc
  }
}

interface MarkdownNode {
  type: string
  lang?: string | null
  value?: string
  name?: string
  attributes?: Array<{ type: string; name: string; value: string }>
  children?: MarkdownNode[]
}

/**
 * Rewrites fenced ```mermaid code blocks into <Diagram chart="..." /> JSX
 * nodes before remark-rehype runs, so Shiki never sees mermaid fences.
 * Verified to compile in both `md` and `mdx` formats with @mdx-js/mdx 3.1.1.
 */
const remarkMermaid: Plugin = () => {
  return (tree) => {
    visit(tree, "code", (node, index, parent) => {
      const codeNode = node as MarkdownNode
      const parentNode = parent as MarkdownNode | undefined
      if (
        codeNode.type === "code" &&
        codeNode.lang === "mermaid" &&
        parentNode?.children &&
        typeof index === "number"
      ) {
        parentNode.children[index] = {
          type: "mdxJsxFlowElement",
          name: "Diagram",
          attributes: [
            {
              type: "mdxJsxAttribute",
              name: "chart",
              value: codeNode.value ?? "",
            },
          ],
          children: [],
        }
      }
    })
  }
}

export type PostFormat = "md" | "mdx"

export interface CompiledPost {
  Content: MDXContent
  toc: TocEntry[]
}

const compileCache = new Map<string, Promise<CompiledPost>>()

export function compilePost(
  source: string,
  format: PostFormat
): Promise<CompiledPost> {
  const key = `${format}\0${source}`
  const cached = compileCache.get(key)
  if (cached) return cached

  const promise = (async () => {
    const file = new VFile(source)
    const compiled = await compile(file, {
      outputFormat: "function-body",
      format,
      remarkPlugins: [remarkGfm, remarkMermaid],
      rehypePlugins: [
        [rehypeShiki, { theme: blogTheme, addLanguageClass: true }],
        rehypeSlug,
        collectToc,
        [
          rehypeAutolinkHeadings,
          {
            behavior: "wrap",
            properties: {
              className: ["heading-anchor"],
              "aria-label": "Link to this section",
            },
          },
        ],
      ],
    })

    const toc = (file.data.toc as TocEntry[] | undefined) ?? []
    const { default: Content } = await run(String(compiled), {
      ...runtime,
      baseUrl: import.meta.url,
    })

    return { Content, toc }
  })()

  compileCache.set(key, promise)
  promise.catch(() => {
    if (compileCache.get(key) === promise) compileCache.delete(key)
  })
  return promise
}
