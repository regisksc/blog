"use client"

import { useRef } from "react"
import { BlogShellProvider, useBlogShell } from "./blog-shell-context"
import { PostWindow } from "./post-window"
import { ManPage } from "./man-page"
import { SITE_HOST } from "@/lib/site"
import type { PublishedPost } from "@/lib/blog/types"

/**
 * The blog window chrome: title bar (prompt + exit), scrollable body, status
 * bar, and the modal layer. Owns the "is a post open" state via the provider
 * so the title bar prompt and the inert/dim backdrop stay in sync with the
 * modal — one live control per state.
 */
function BlogShellChrome({
  posts,
  children,
}: {
  posts: PublishedPost[]
  children: React.ReactNode
}) {
  const { openSlug, showMan } = useBlogShell()
  const scrollRef = useRef<HTMLDivElement>(null)

  const openPost = posts.find((p) => p.slug === openSlug) ?? null
  const prompt = openPost ? `less ${openPost.slug}.md` : "blog"

  return (
    <div
      data-blog-frame
      className={`blog-frame blog-tui flex h-dvh w-screen flex-col overflow-hidden bg-background font-sans text-foreground ${openSlug ? "blog-backdrop-dim" : ""}`}
    >
      {/* Title bar — TUI shell chrome. Dims + goes inert while a post is open. */}
      <header className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-b border-border px-3 font-mono text-sm">
        <p className="truncate" aria-live="polite">
          <span className="text-muted-foreground">regis@dev</span>
          <span className="text-muted-foreground"> ~/blog </span>
          <span className="text-primary">❯</span>{" "}
          <span className={openSlug ? "text-muted-foreground" : "text-foreground"}>{prompt}</span>
        </p>
      </header>

      {/* Scrollable body — owns the document scroll. */}
      <div
        ref={scrollRef}
        data-blog-scroll
        className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden terminal-scrollbar"
      >
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">{children}</div>
      </div>

      {/* Status bar */}
      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-4 py-2 font-mono text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-3">
          <a
            href="/"
            className="shrink-0 text-foreground underline decoration-dotted underline-offset-2 transition-colors hover:text-primary focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary"
            aria-label="Back to portfolio"
            title="back to portfolio"
          >
            ← back to portfolio
          </a>
          <span className="hidden truncate sm:inline">
            <span className="text-primary">$</span> {SITE_HOST}/blog
          </span>
        </span>
        <span className="hidden sm:inline opacity-60">/? man blog · j/k navigate</span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-primary animate-subtle-pulse" aria-hidden />
          static export
        </span>
      </footer>

      {/* Modal layer (portal to body) */}
      <PostWindow />

      {/* Man-page help overlay */}
      {showMan && <ManPage />}
    </div>
  )
}

export function BlogShell({
  posts,
  children,
}: {
  posts: PublishedPost[]
  children: React.ReactNode
}) {
  return (
    <BlogShellProvider posts={posts}>
      <BlogShellChrome posts={posts} children={children} />
    </BlogShellProvider>
  )
}
