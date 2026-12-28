import type { Metadata } from "next"
import type { BlogPost } from "@/lib/blog/types"
import siteData from "./site-data.json"

export const SITE_URL = siteData.siteUrl
export const SITE_HOST = siteData.siteHost
export const SITE_NAME = siteData.siteName
export const SITE_TITLE = siteData.siteTitle
export const SITE_DESCRIPTION = siteData.siteDescription
export const BLOG_TITLE = siteData.blogTitle
export const BLOG_DESCRIPTION = siteData.blogDescription
export const AUTHOR = siteData.author
export const VERIFIED_SAME_AS = siteData.sameAs
export const SKILLS = siteData.skills
export const REPL_OVERVIEW = siteData.replOverview
export const AI_CRAWLERS = siteData.aiCrawlers

export const OG_IMAGE_WIDTH = 1200
export const OG_IMAGE_HEIGHT = 630
export const DEFAULT_OG_IMAGE_PATH = "/og/default.png"

const STUB_ASSET_PATHS = new Set([
  "/apple-icon.png",
  "/icon-dark-32x32.png",
  "/icon-light-32x32.png",
  "/resume.pdf",
])

function requireProfile(host: string): string {
  const match = VERIFIED_SAME_AS.find((url) => new URL(url).host === host)
  if (!match) {
    throw new Error(`Missing verified sameAs profile for host: ${host}`)
  }
  return match
}

export const SITE_PROFILES = {
  github: requireProfile("github.com"),
  linkedin: requireProfile("linkedin.com"),
} as const

export function absoluteUrl(inputPath: string): string {
  if (/^https?:\/\//i.test(inputPath)) return inputPath
  const normalized = inputPath.startsWith("/") ? inputPath : `/${inputPath}`
  return new URL(normalized, SITE_URL).toString()
}

export function getPostCanonicalUrl(
  post: Pick<BlogPost, "slug" | "canonicalUrl">
): string {
  return post.canonicalUrl || `${SITE_URL}/blog/${post.slug}`
}

function isStubAsset(src: string): boolean {
  try {
    const pathname = new URL(src, SITE_URL).pathname
    return STUB_ASSET_PATHS.has(pathname)
  } catch {
    return false
  }
}

export interface OgImageMeta {
  url: string
  width?: number
  height?: number
  alt: string
}

export function getPostOgImage(
  post: Pick<BlogPost, "slug" | "title" | "coverImage">
): OgImageMeta {
  const cover = post.coverImage
  if (cover?.src && !isStubAsset(cover.src)) {
    return {
      url: cover.src,
      ...(cover.width ? { width: cover.width } : {}),
      ...(cover.height ? { height: cover.height } : {}),
      alt: cover.alt,
    }
  }
  return {
    url: `/og/${post.slug}.png`,
    width: OG_IMAGE_WIDTH,
    height: OG_IMAGE_HEIGHT,
    alt: post.title,
  }
}

export function buildAlternates({
  canonical,
  types,
}: {
  canonical: string
  types?: NonNullable<Metadata["alternates"]>["types"]
}): NonNullable<Metadata["alternates"]> {
  return {
    canonical,
    ...(types ? { types } : {}),
  }
}
