import fs from "fs"
import path from "path"
import matter from "gray-matter"
import type { MDXContent } from "mdx/types"
import { compilePost, type PostFormat } from "./mdx"
import { estimateReadingMinutes } from "./reading-time"
import { postFrontmatterSchema } from "./schema"
import type {
  BlogPost,
  PostStatus,
  PostSummary,
  PublishedPost,
  PublishedSummary,
} from "./types"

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

function listPostFiles(): string[] {
  if (!fs.existsSync(CONTENT_DIR)) return []
  return fs
    .readdirSync(CONTENT_DIR)
    .filter((f) => (f.endsWith(".md") || f.endsWith(".mdx")) && !f.startsWith("."))
}

function parsePostFile(file: string) {
  const raw = fs.readFileSync(path.join(CONTENT_DIR, file), "utf8")
  const { data, content } = matter(raw)
  const parsed = postFrontmatterSchema.safeParse(normalizeDates(data))
  if (!parsed.success) {
    // Hard-fail at build so a bad post can never silently ship.
    throw new Error(`content/posts/${file}: invalid frontmatter\n${formatZod(parsed.error)}`)
  }
  const fm = parsed.data
  const format: PostFormat = file.endsWith(".mdx") ? "mdx" : "md"
  const slug = fm.slug ?? file.replace(/\.(md|mdx)$/, "")
  return { fm, content, format, slug }
}

async function buildPostEntry(
  parsed: ReturnType<typeof parsePostFile>
): Promise<{ post: BlogPost; Content: MDXContent }> {
  const { fm, content, format, slug } = parsed
  const { Content, toc } = await compilePost(content, format)
  const wordCount = content.trim().split(/\s+/).filter(Boolean).length
  const excerpt = fm.excerpt?.trim() || deriveExcerpt(content)
  const featured = fm.featured

  const post: BlogPost = {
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
  }

  return { post, Content }
}

function sortPublished<T extends PostSummary>(posts: T[]): T[] {
  return posts.sort((a, b) => {
    const byFeatured = Number(b.featured ?? false) - Number(a.featured ?? false)
    if (byFeatured !== 0) return byFeatured
    const da = Date.parse(a.publishedAt ?? a.updatedAt) || 0
    const db = Date.parse(b.publishedAt ?? b.updatedAt) || 0
    return db - da
  })
}

export function toPostSummary(post: BlogPost): PostSummary {
  const { body: _body, ...summary } = post
  return summary
}

export async function loadPostContent(
  slug: string
): Promise<{ post: BlogPost; Content: MDXContent } | null> {
  for (const file of listPostFiles()) {
    const parsed = parsePostFile(file)
    if (parsed.slug === slug) {
      return buildPostEntry(parsed)
    }
  }
  return null
}

export async function loadPost(slug: string): Promise<BlogPost | null> {
  const loaded = await loadPostContent(slug)
  return loaded?.post ?? null
}

export async function loadAllPosts(): Promise<BlogPost[]> {
  const posts = await Promise.all(
    listPostFiles().map(async (file) => {
      const { post } = await buildPostEntry(parsePostFile(file))
      return { file, post }
    })
  )
  const seen = new Map<string, string>()
  for (const { file, post } of posts) {
    const prev = seen.get(post.slug)
    if (prev) {
      throw new Error(
        `Duplicate post slug "${post.slug}" in content/posts/${prev} and content/posts/${file}`
      )
    }
    seen.set(post.slug, file)
  }
  return posts.map(({ post }) => post)
}

/**
 * Draft preview is strictly gated to local development so drafts can never
 * leak into a production static export, even if `BLOG_SHOW_DRAFTS=1` is set.
 */
export function isDraftPreviewEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" &&
    process.env.BLOG_SHOW_DRAFTS === "1"
  )
}

/**
 * Whether a post is eligible to be listed and rendered on the blog routes.
 * Drafts appear only during local development when `BLOG_SHOW_DRAFTS=1`.
 */
export function isListed(post: Pick<BlogPost, "status">): boolean {
  return (
    post.status === "published" ||
    (isDraftPreviewEnabled() && post.status === "draft")
  )
}

/**
 * Posts eligible for export: published (or newly-automatically published).
 * In local development with `BLOG_SHOW_DRAFTS=1`, drafts are included for
 * preview; production builds never include drafts even if the flag is set.
 * Sorted featured-first, then newest-first.
 */
export async function loadPublishedPosts(): Promise<PublishedPost[]> {
  const all = await loadAllPosts()
  return sortPublished(
    all.filter((p): p is PublishedPost => isListed(p))
  )
}

/**
 * Published post summaries without raw `body` — safe to pass to client
 * components and layouts without leaking post bodies into shared RSC payloads.
 */
export async function loadPublishedSummaries(): Promise<PublishedSummary[]> {
  const published = await loadPublishedPosts()
  return published.map((p) => toPostSummary(p) as PublishedSummary)
}

function formatZod(error: import("zod").ZodError): string {
  return error.issues.map((i) => `  ${i.path.join(".")}: ${i.message}`).join("\n")
}
