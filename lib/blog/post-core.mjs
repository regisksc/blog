import fs from "fs"
import path from "path"
import matter from "gray-matter"
import { z } from "zod"

export const SUPPORTED_POST_EXTENSIONS = [".md", ".mdx"]
export const DEFAULT_CONTENT_DIR = path.join(/*turbopackIgnore: true*/ process.cwd(), "content", "posts")

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/

const coverImageSchema = z
  .object({
    src: z.string().min(1),
    alt: z.string().min(1, "cover image requires non-empty, meaningful alt"),
    caption: z.string().optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
  })
  .optional()

/**
 * Author-facing frontmatter schema. Validated at build time by both Next.js
 * and Node 22 postbuild scripts. Rejects malformed posts early.
 */
export const postFrontmatterSchema = z
  .object({
    slug: z.string().regex(SLUG_RE, "slug must be kebab-case (a-z0-9 + hyphen)"),
    title: z.string().min(1).max(80, "title <= 80 chars"),
    subtitle: z.string().optional(),
    excerpt: z.string().optional(),
    status: z.enum(["draft", "scheduled", "published", "archived"]).default("draft"),
    publishedAt: z
      .string()
      .regex(ISO_RE, "publishedAt must be ISO 8601")
      .optional(),
    scheduledFor: z
      .string()
      .regex(ISO_RE, "scheduledFor must be ISO 8601")
      .optional(),
    updatedAt: z.string().regex(ISO_RE, "updatedAt must be ISO 8601"),
    tags: z.array(z.string().min(1)).min(1, "at least 1 tag").max(8, "at most 8 tags"),
    series: z
      .object({
        name: z.string().min(1),
        order: z.number().int().positive(),
      })
      .strict()
      .optional(),
    coverImage: coverImageSchema.optional(),
    canonicalUrl: z.string().url().optional(),
    featured: z.boolean().optional(),
    authors: z.array(z.string().min(1)).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.status === "published" && !data.publishedAt) {
      ctx.addIssue({
        code: "custom",
        path: ["publishedAt"],
        message: "publishedAt is required when status === 'published'",
      })
    }
    if (data.status === "scheduled" && !data.scheduledFor) {
      ctx.addIssue({
        code: "custom",
        path: ["scheduledFor"],
        message: "scheduledFor is required when status === 'scheduled'",
      })
    }
  })

/** Derive a kebab-case tag from free-form input. */
export function toKebab(tag) {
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
export function normalizeDates(fm) {
  const out = { ...fm }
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
export function effectiveStatus(fm, now = new Date()) {
  if (fm.status === "scheduled" && fm.scheduledFor && new Date(fm.scheduledFor) <= now) {
    return "published"
  }
  return fm.status
}

/** Extract the first substantial paragraph as a fallback excerpt. */
export function deriveExcerpt(body) {
  const paragraph = body
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`]*`/g, "")
    .split(/\n\n+/)
    .map((p) => p.replace(/[#>*_\-[\]()!]/g, "").trim())
    .find((p) => p.length > 0)
  const cleaned = (paragraph ?? "").replace(/\s+/g, " ").trim()
  return cleaned.length > 160 ? `${cleaned.slice(0, 157).trim()}…` : cleaned
}

function formatZod(error) {
  return error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")
}

function isSupportedPostFile(filename) {
  return (
    !filename.startsWith(".") &&
    SUPPORTED_POST_EXTENSIONS.some((ext) => filename.endsWith(ext))
  )
}

export function loadRawPosts({ contentDir = DEFAULT_CONTENT_DIR, now = new Date() } = {}) {
  if (!fs.existsSync(contentDir)) return []

  const filenames = fs.readdirSync(contentDir).filter(isSupportedPostFile)
  const posts = []
  const seenSlugs = new Map()

  for (const file of filenames) {
    const raw = fs.readFileSync(path.join(/*turbopackIgnore: true*/ contentDir, file), "utf8")
    const { data, content } = matter(raw)
    const parsed = postFrontmatterSchema.safeParse(normalizeDates(data))
    if (!parsed.success) {
      throw new Error(`content/posts/${file}: invalid frontmatter\n${formatZod(parsed.error)}`)
    }
    const fm = parsed.data
    const slug = fm.slug ?? path.basename(file, path.extname(file))
    if (seenSlugs.has(slug)) {
      throw new Error(
        `Duplicate post slug "${slug}" found in ${seenSlugs.get(slug)} and ${file}`
      )
    }
    seenSlugs.set(slug, file)
    const wordCount = content.trim().split(/\s+/).filter(Boolean).length
    const excerpt = fm.excerpt?.trim() || deriveExcerpt(content)

    posts.push({
      file,
      id: slug,
      slug,
      title: fm.title,
      subtitle: fm.subtitle,
      excerpt,
      status: effectiveStatus(fm, now),
      publishedAt: fm.publishedAt,
      scheduledFor: fm.scheduledFor,
      updatedAt: fm.updatedAt,
      tags: [...new Set(fm.tags.map(toKebab).filter(Boolean))],
      series: fm.series,
      coverImage: fm.coverImage,
      canonicalUrl: fm.canonicalUrl,
      featured: fm.featured,
      authors: fm.authors ?? ["Regis Kian"],
      wordCount,
      body: content,
    })
  }

  return posts
}

/**
 * Posts eligible for production export: published (or past-due scheduled),
 * never draft or future-scheduled. Sorted featured-first, then newest-first.
 */
export function loadRawPublishedPosts(options = {}) {
  return loadRawPosts(options)
    .filter((p) => p.status === "published")
    .sort((a, b) => {
      const byFeatured = Number(b.featured ?? false) - Number(a.featured ?? false)
      if (byFeatured !== 0) return byFeatured
      const da = Date.parse(a.publishedAt ?? a.updatedAt) || 0
      const db = Date.parse(b.publishedAt ?? b.updatedAt) || 0
      return db - da
    })
}
