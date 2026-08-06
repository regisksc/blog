"use client"

import { useState } from "react"
import type { PublishedPost } from "@/lib/blog/types"
import { PostWindow } from "./post-window"

function formatDate(iso?: string): string {
  if (!iso) return ""
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

interface PostRowProps {
  post: PublishedPost
  onOpen: (post: PublishedPost) => void
}

/**
 * A single changelog row in the index: date · title · tags · reading time.
 * Clicking opens the post in the modal; the slug is the deep-link to the full
 * page for sharing.
 */
export function PostRow({ post, onOpen }: PostRowProps) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onOpen(post)}
        className="group flex w-full items-baseline gap-4 rounded-sm px-2 py-2.5 text-left transition-colors hover:bg-muted focus:outline-none focus-visible:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        aria-label={`Open post: ${post.title}`}
      >
        <time className="shrink-0 font-mono text-xs text-muted-foreground" dateTime={post.publishedAt ?? post.updatedAt}>
          {formatDate(post.publishedAt ?? post.updatedAt)}
        </time>
        <span className="flex-1 min-w-0">
          <span className="block truncate font-mono text-sm text-foreground group-hover:text-primary">
            {post.title}
            {post.featured ? <span className="ml-1 text-primary" aria-hidden>★</span> : null}
          </span>
          <span className="mt-0.5 block truncate font-mono text-xs text-muted-foreground">
            {post.excerpt}
          </span>
        </span>
        <span className="hidden shrink-0 gap-1.5 sm:flex">
          {post.tags.slice(0, 3).map((tag) => (
            <span key={tag} className="rounded-full border border-border bg-secondary px-2 py-0.5 font-mono text-[11px] text-secondary-foreground">
              #{tag}
            </span>
          ))}
        </span>
        <span className="shrink-0 font-mono text-xs text-muted-foreground">{post.readingTime} min</span>
      </button>
    </li>
  )
}

interface PostIndexProps {
  posts: PublishedPost[]
}

/**
 * Client index: changelog listing + client-side search/filter + the PostWindow
 * modal that opens a post in place. Everything runs over the server-preloaded
 * static list (no runtime fetch).
 */
export function PostIndex({ posts }: PostIndexProps) {
  const [query, setQuery] = useState("")
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [openPost, setOpenPost] = useState<PublishedPost | null>(null)

  const allTags = [...new Set(posts.flatMap((p) => p.tags))].sort()

  const filtered = posts.filter((post) => {
    if (activeTag && !post.tags.includes(activeTag)) return false
    if (!query.trim()) return true
    const q = query.trim().toLowerCase()
    return (
      post.title.toLowerCase().includes(q) ||
      post.excerpt.toLowerCase().includes(q) ||
      post.tags.some((t) => t.includes(q))
    )
  })

  const close = () => setOpenPost(null)
  // returnFocusRef picks the last opened row so focus returns on close.
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="search posts…  ( / )"
          aria-label="Search posts"
          className="w-full rounded-sm border border-border bg-card px-3 py-2 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring"
        />
      </div>

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by tag">
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            className={`rounded-full border px-2.5 py-1 font-mono text-xs transition-colors ${
              activeTag === null
                ? "border-primary bg-primary text-primary-foreground"
                : "border-border bg-secondary text-secondary-foreground hover:bg-muted"
            }`}
          >
            all
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setActiveTag(activeTag === tag ? null : tag)}
              className={`rounded-full border px-2.5 py-1 font-mono text-xs transition-colors ${
                activeTag === tag
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-secondary text-secondary-foreground hover:bg-muted"
              }`}
            >
              #{tag}
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between px-2 font-mono text-xs text-muted-foreground">
        <span>{filtered.length} post{filtered.length === 1 ? "" : "s"}</span>
        {(query || activeTag) && (
          <button
            type="button"
            className="underline underline-offset-2 hover:text-primary"
            onClick={() => {
              setQuery("")
              setActiveTag(null)
            }}
          >
            clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-sm border border-border bg-card px-4 py-10 text-center font-mono text-sm text-muted-foreground">
          <p>no posts matching</p>
          <button
            type="button"
            className="mt-2 underline underline-offset-2 hover:text-primary"
            onClick={() => {
              setQuery("")
              setActiveTag(null)
            }}
          >
            clear filters
          </button>
        </div>
      ) : (
        <ul className="divide-y divide-border rounded-sm border border-border bg-background/40">
          {filtered.map((post) => (
            <PostRow key={post.slug} post={post} onOpen={setOpenPost} />
          ))}
        </ul>
      )}

      <PostWindow post={openPost} onClose={close} />
    </div>
  )
}