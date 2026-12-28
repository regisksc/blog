"use client"

import Link from "next/link"
import type { PublishedSummary } from "@/lib/blog/types"

function formatDate(iso?: string): string {
  if (!iso) return ""
  return new Date(iso).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" })
}

/**
 * Terminal-surface blog index: condensed changelog rows printed into the
 * scrollback, each linking out to its real `/blog/<slug>/` page.
 */
export function BlogCommand({ posts }: { posts: PublishedSummary[] }) {
  if (posts.length === 0) {
    return (
      <div className="font-mono text-sm text-muted-foreground">
        <p>blog: no published posts yet.</p>
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-1 font-mono text-sm">
      <p className="text-muted-foreground">~/blog — {posts.length} post{posts.length === 1 ? "" : "s"}</p>
      {posts.map((post) => (
        <div key={post.slug} className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <span className="shrink-0 text-xs text-muted-foreground">
            {formatDate(post.publishedAt ?? post.updatedAt)}
          </span>
          <Link
            href={`/blog/${post.slug}/`}
            className="text-foreground underline underline-offset-2 hover:text-primary"
          >
            {post.title}
          </Link>
          <span className="hidden shrink-0 gap-1 sm:flex">
            {post.tags.slice(0, 3).map((tag) => (
              <span key={tag} className="text-xs text-muted-foreground">#{tag}</span>
            ))}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground">[{post.readingTime}m]</span>
        </div>
      ))}
      <p>
        <Link href="/blog/" className="text-primary underline underline-offset-2 hover:text-primary-foreground">
          open full blog →
        </Link>
      </p>
    </div>
  )
}