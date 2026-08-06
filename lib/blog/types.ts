export type PostStatus = "draft" | "scheduled" | "published" | "archived"

export interface TocEntry {
  id: string
  text: string
  level: number
}

export interface CoverImage {
  src: string
  alt: string
  caption?: string
  width?: number
  height?: number
}

export interface BlogPost {
  /** === slug. Single source of truth to prevent drift. */
  id: string
  slug: string
  title: string
  subtitle?: string
  excerpt: string
  status: PostStatus
  /** ISO 8601; required when status === "published" */
  publishedAt?: string
  /** ISO 8601; required when status === "scheduled" */
  scheduledFor?: string
  /** ISO 8601; always required */
  updatedAt: string
  tags: string[]
  series?: { name: string; order: number }
  coverImage?: CoverImage
  /** minutes; auto-computed (≈200 wpm) when absent */
  readingTime: number
  canonicalUrl?: string
  /** pins ★ to top of index */
  featured?: boolean
  /** default ["Regis Kian"] */
  authors: string[]

  // Derived at build, never authored
  toc: TocEntry[]
  wordCount: number
  /** markdown source */
  body: string
  /** rendered HTML (shiki-highlighted, safe) */
  html: string
}

export type PublishedPost = BlogPost & { status: "published" }
