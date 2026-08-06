import fs from "fs"
import path from "path"
import matter from "gray-matter"
import { postFrontmatterSchema } from "./schema"
import { renderMarkdown } from "./markdown"
import { estimateReadingMinutes } from "./reading-time"
import type { BlogPost, PostStatus, PublishedPost } from "./types"

const CONTENT_DIR = path.join(process.cwd(), "content/posts")

/** Derive a kebab-case tag from free-form input. */
function toKebab(tag: string): string {
  return tag
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
}

/**
 * gray-matter (js-yaml) parses ISO 8601 timestamps into `Date` objects. The
 * schema requires ISO strings, so normalize every date field back to the
 * canonical `Z` string form before validation.
 */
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

/**
 * Effective publish status: a post whose frontmatter `status` is "scheduled"
 * turns into "published" once `scheduledFor` is in the past (nearest-build
 * semantics — the page renders whenever the next build happens).
 */
function effectiveStatus(fm: { status: PostStatus; scheduledFor?: string }): PostStatus {
  if (fm.status === "scheduled" && fm.scheduledFor && new Date(fm.scheduledFor) <= new Date()) {
    return "published"
  }
  return fm.status
}

/** Extract the first substantial paragraph as a fallback excerpt. */
function deriveExcerpt(body: string): string {
  const paragraph = body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`]*`/g, "")
    .split(/\n\n+/)
    .map((p) => p.replace(/[#>*_\-[\]()!]/g, "").trim())
    .find((p) => p.length > 0)
  const cleaned = (paragraph ?? "").replace(/\s+/g, " ").trim()
  return cleaned.length > 160 ? `${cleaned.slice(0, 157).trim()}…` : cleaned
}

export async function loadPost(slug: string): Promise<BlogPost | null> {
  return (await loadAllPosts()).find((p) => p.slug === slug) ?? null
}

export async function loadAllPosts(): Promise<BlogPost[]> {
  if (!fs.existsSync(CONTENT_DIR)) return []

  const filenames = fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => f.endsWith(".md") && !f.startsWith("."))

  const posts: BlogPost[] = []
  for (const file of filenames) {
    const raw = fs.readFileSync(path.join(CONTENT_DIR, file), "utf8")
    const { data, content } = matter(raw)
    const parsed = postFrontmatterSchema.safeParse(normalizeDates(data))
    if (!parsed.success) {
      // Hard-fail at build so a bad post can never silently ship.
      throw new Error(`content/posts/${file}: invalid frontmatter\n${formatZod(parsed.error)}`)
    }
    const fm = parsed.data

    const slug = fm.slug ?? file.replace(/\.md$/, "")
    const { html, toc } = await renderMarkdown(content)
    const wordCount = content.trim().split(/\s+/).filter(Boolean).length
    const excerpt = fm.excerpt?.trim() || deriveExcerpt(content)
    const featured = fm.featured

    posts.push({
      id: slug,
      slug,
      title: fm.title,
      subtitle: fm.subtitle,
      excerpt,
      status: effectiveStatus(fm),
      publishedAt: fm.publishedAt,
      scheduledFor: fm.scheduledFor,
      updatedAt: fm.updatedAt,
      tags: [...new Set(fm.tags.map(toKebab).filter(Boolean))],
      series: fm.series,
      coverImage: fm.coverImage,
      readingTime: estimateReadingMinutes(content),
      canonicalUrl: fm.canonicalUrl,
      featured,
      authors: fm.authors ?? ["Regis Kian"],
      toc,
      wordCount,
      body: content,
      html,
    })
  }

  return posts
}

/**
 * Posts eligible for production export: published (or newly-automatically
 * published), never draft/scheduled. Sorted newest-first.
 */
export async function loadPublishedPosts(): Promise<PublishedPost[]> {
  const all = await loadAllPosts()
  return all
    .filter((p) => p.status === "published")
    .sort((a, b) => {
      const byFeatured =
        Number(b.featured ?? false) - Number(a.featured ?? false)
      if (byFeatured !== 0) return byFeatured
      const da = Date.parse(a.publishedAt ?? a.updatedAt) || 0
      const db = Date.parse(b.publishedAt ?? b.updatedAt) || 0
      return db - da
    }) as PublishedPost[]
}

function formatZod(error: import("zod").ZodError): string {
  return error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")
}