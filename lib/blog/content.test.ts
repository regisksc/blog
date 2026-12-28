import fs from "node:fs"
import path from "node:path"
import matter from "gray-matter"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { mdxComponents } from "@/components/blog/mdx/registry"
import { compilePost, type PostFormat } from "./mdx"
import { postFrontmatterSchema } from "./schema"

const SHIKI_TIMEOUT = 20_000
const CONTENT_DIR = path.join(process.cwd(), "content", "posts")
const PUBLIC_DIR = path.join(process.cwd(), "public")

function toKebab(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

function normalizeDates(fm: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = { ...fm }
  for (const key of ["publishedAt", "scheduledFor", "updatedAt"]) {
    const value = out[key]
    if (value instanceof Date) {
      out[key] = value.toISOString().replace(/\.\d{3}Z$/, "Z")
    }
  }
  return out
}

interface FenceScanResult {
  errors: string[]
  proseLines: string[]
}

function scanBodyStructure(body: string): FenceScanResult {
  const lines = body.split(/\r?\n/)
  const errors: string[] = []
  const proseLines: string[] = []

  let fenceChar: "`" | "~" | null = null
  let fenceLen = 0

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i]
    const lineNo = i + 1

    if (fenceChar === null) {
      const openMatch = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/)
      if (openMatch) {
        const marker = openMatch[1]
        const info = openMatch[2].trim()
        const lang = info.split(/\s+/)[0] ?? ""
        if (!lang) {
          errors.push(`line ${lineNo}: fenced code block is missing a language identifier`)
        }
        fenceChar = marker[0] as "`" | "~"
        fenceLen = marker.length
        continue
      }

      if (/^ {0,3}#(?:\s|$)/.test(line)) {
        errors.push(`line ${lineNo}: H1 heading ("# ") is not allowed in post body`)
      }
      proseLines.push(line)
    } else {
      const closeRe = new RegExp(`^ {0,3}${fenceChar}{${fenceLen},}[ \\t]*$`)
      if (closeRe.test(line)) {
        fenceChar = null
        fenceLen = 0
      }
    }
  }

  return { errors, proseLines }
}

function stripNonProse(text: string, format: PostFormat): string {
  let out = text
  if (format === "mdx") {
    out = out.replace(/\{\/\*[\s\S]*?\*\/\}/g, "")
  }
  // Remove inline code spans so literal syntax examples do not trigger image checks.
  return out.replace(/(`+)([^`]*?)\1/g, "")
}

function extractAttr(attrs: string, name: string): { present: boolean; value: string | null } {
  const re = new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|\\{\\s*(?:"([^"]*)"|'([^']*)')\\s*\\}|\\{([^}]*)\\})`)
  const match = attrs.match(re)
  if (!match) return { present: false, value: null }
  const literal = match[1] ?? match[2] ?? match[3] ?? match[4]
  return { present: true, value: literal !== undefined ? literal : null }
}

function checkImages(prose: string, slug: string): string[] {
  const errors: string[] = []
  const expectedPrefix = `/blog/${slug}/`

  const validateImage = (label: string, src: string | null, alt: string | null) => {
    if (alt === null || alt.trim().length === 0) {
      errors.push(`${label}: image requires non-empty alt text`)
    }
    if (src === null || src.trim().length === 0) {
      errors.push(`${label}: image requires a static root-absolute src under ${expectedPrefix}`)
      return
    }
    const cleanSrc = src.split(/[?#]/)[0]
    if (!cleanSrc.startsWith(expectedPrefix)) {
      errors.push(`${label}: image src "${src}" must start with "${expectedPrefix}"`)
      return
    }
    const normalized = path.posix.normalize(cleanSrc)
    if (!normalized.startsWith(expectedPrefix)) {
      errors.push(`${label}: image src "${src}" escapes "${expectedPrefix}"`)
      return
    }
    const diskPath = path.join(PUBLIC_DIR, normalized.slice(1))
    if (!fs.existsSync(diskPath)) {
      errors.push(`${label}: image file missing at public/${normalized.slice(1)}`)
    }
  }

  for (const match of prose.matchAll(/!\[([^\]]*)\]\(([^)\s]+)(?:\s+["'][^"']*["'])?\)/g)) {
    validateImage(`markdown image (${match[2]})`, match[2], match[1])
  }

  for (const match of prose.matchAll(/<img\b([^>]*)>/gi)) {
    const attrs = match[1]
    const src = extractAttr(attrs, "src")
    const alt = extractAttr(attrs, "alt")
    validateImage(
      `JSX <img>`,
      src.present ? src.value : null,
      alt.present ? alt.value : null
    )
  }

  return errors
}

function listPostFiles(): string[] {
  if (!fs.existsSync(CONTENT_DIR)) return []
  return fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => (f.endsWith(".md") || f.endsWith(".mdx")) && !f.startsWith("."))
    .sort()
}

describe("blog content check", () => {
  it(
    "validates every post in content/posts/",
    async () => {
      const files = listPostFiles()
      expect(files.length).toBeGreaterThan(0)

      const errors: string[] = []
      const tags = new Set<string>()

      for (const file of files) {
        const prefix = `content/posts/${file}`
        const raw = fs.readFileSync(path.join(CONTENT_DIR, file), "utf8")
        const { data, content } = matter(raw)
        const parsed = postFrontmatterSchema.safeParse(normalizeDates(data))

        if (!parsed.success) {
          for (const issue of parsed.error.issues) {
            errors.push(`${prefix}: frontmatter ${issue.path.join(".")}: ${issue.message}`)
          }
          continue
        }

        const fm = parsed.data
        const format: PostFormat = file.endsWith(".mdx") ? "mdx" : "md"
        const basename = file.replace(/\.(md|mdx)$/, "")

        if (!file.startsWith("_") && basename !== fm.slug) {
          errors.push(
            `${prefix}: filename "${basename}" must match frontmatter slug "${fm.slug}"`
          )
        }

        if (fm.excerpt !== undefined && fm.excerpt.trim().length > 160) {
          errors.push(
            `${prefix}: excerpt is ${fm.excerpt.trim().length} chars (max 160)`
          )
        }

        for (const tag of fm.tags) {
          const kebab = toKebab(tag)
          if (kebab) tags.add(kebab)
        }

        const scan = scanBodyStructure(content)
        for (const err of scan.errors) {
          errors.push(`${prefix}: ${err}`)
        }

        const prose = stripNonProse(scan.proseLines.join("\n"), format)
        for (const err of checkImages(prose, fm.slug)) {
          errors.push(`${prefix}: ${err}`)
        }

        try {
          const { Content } = await compilePost(content, format)
          renderToStaticMarkup(createElement(Content, { components: mdxComponents }))
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err)
          errors.push(`${prefix}: compile/render failed: ${message}`)
        }
      }

      const sortedTags = [...tags].sort()
      console.info(
        `Existing tag vocabulary (${sortedTags.length}): ${sortedTags.join(", ")}`
      )

      expect(errors, errors.join("\n")).toEqual([])
    },
    SHIKI_TIMEOUT
  )
})
