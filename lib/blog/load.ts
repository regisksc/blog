import { loadRawPosts, loadRawPublishedPosts } from "./post-core.mjs"
import { renderMarkdown } from "./markdown"
import { estimateReadingMinutes } from "./reading-time"
import type { BlogPost, PublishedPost } from "./types"

export async function loadPost(slug: string): Promise<PublishedPost | null> {
  return (await loadPublishedPosts()).find((p) => p.slug === slug) ?? null
}

async function hydratePost(raw: ReturnType<typeof loadRawPosts>[number]): Promise<BlogPost> {
  const { html, toc } = await renderMarkdown(raw.body)
  const { file: _file, ...rest } = raw
  return {
    ...rest,
    readingTime: estimateReadingMinutes(raw.body),
    toc,
    html,
  }
}

export async function loadAllPosts(): Promise<BlogPost[]> {
  return Promise.all(loadRawPosts().map(hydratePost))
}

/**
 * Posts eligible for production export: published (or newly-automatically
 * published), never draft/scheduled. Sorted featured-first, then newest-first.
 */
export async function loadPublishedPosts(): Promise<PublishedPost[]> {
  const hydrated = await Promise.all(loadRawPublishedPosts().map(hydratePost))
  return hydrated as PublishedPost[]
}
