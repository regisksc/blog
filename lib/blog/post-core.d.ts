import type { z } from "zod"
import type { CoverImage, PostStatus } from "./types"

export const SUPPORTED_POST_EXTENSIONS: readonly [".md", ".mdx"]
export const DEFAULT_CONTENT_DIR: string

export interface RawPost {
  file: string
  id: string
  slug: string
  title: string
  subtitle?: string
  excerpt: string
  status: PostStatus
  publishedAt?: string
  scheduledFor?: string
  updatedAt: string
  tags: string[]
  series?: { name: string; order: number }
  coverImage?: CoverImage
  canonicalUrl?: string
  featured?: boolean
  authors: string[]
  wordCount: number
  body: string
}

export interface LoadRawPostsOptions {
  contentDir?: string
  now?: Date
}

export const postFrontmatterSchema: z.ZodType<{
  slug: string
  title: string
  subtitle?: string
  excerpt?: string
  status: PostStatus
  publishedAt?: string
  scheduledFor?: string
  updatedAt: string
  tags: string[]
  series?: { name: string; order: number }
  coverImage?: CoverImage
  canonicalUrl?: string
  featured?: boolean
  authors?: string[]
}>

export function toKebab(tag: string): string
export function normalizeDates(fm: Record<string, unknown>): Record<string, unknown>
export function effectiveStatus(
  fm: { status: PostStatus; scheduledFor?: string },
  now?: Date
): PostStatus
export function deriveExcerpt(body: string): string
export function loadRawPosts(options?: LoadRawPostsOptions): RawPost[]
export function loadRawPublishedPosts(options?: LoadRawPostsOptions): RawPost[]
