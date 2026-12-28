"use client"

import { useRef } from "react"
import { BlogShellProvider, useBlogShell } from "./blog-shell-context"
import { PostIndex } from "./post-index"
import { ManPage } from "./man-page"
import type { PublishedSummary } from "@/lib/blog/types"

/**
 * The blog window chrome: title bar (prompt), scrollable body, status bar,
 * and the route-as-modal slot.
 *
 * In modal mode, `children` renders as a sibling OUTSIDE `[data-blog-frame]`
 * so `.blog-backdrop-dim` (`filter: brightness(...)`) never dims the modal
 * and never breaks `position: fixed` without requiring a portal.
 */
function BlogShellChrome({
  posts,
  children,
}: {
  posts: PublishedSummary[]
  children: React.ReactNode
}) {
  const { mode, openSlug, activeSlug, showMan } = useBlogShell()
  const scrollRef = useRef<HTMLDivElement>(null)

  const activePost = posts.find((p) => p.slug === activeSlug) ?? null
  const prompt = activePost ? `less ${activePost.slug}.md` : "blog"
  const isModal = mode === "modal" && activePost !== null
  const showChildrenInBody =
    mode === "reader" || (mode === "modal" && activePost === null)

  return (
    <>
      <div
        data-blog-frame
        className={`blog-frame blog-tui flex h-dvh w-screen flex-col overflow-hidden bg-background font-sans text-foreground ${isModal ? "blog-backdrop-dim" : ""}`}
      >
        {/* Title bar — TUI shell chrome. Dims + goes inert while modal is open. */}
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
          <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">
            {showChildrenInBody ? (
              children
            ) : (
              <main className="flex flex-col gap-6">
                <header className="border-b border-border pb-4">
                  <h1 className="font-mono text-sm text-muted-foreground">~/blog</h1>
                  <p className="mt-1 font-mono text-xs text-muted-foreground">
                    changelog of things i&apos;ve learned — click a row to read it, ? for man
                  </p>
                </header>
                <PostIndex />
              </main>
            )}
          </div>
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
              <span className="text-primary">$</span> regis.isroot.in/blog
            </span>
          </span>
          <span className="hidden sm:inline opacity-60">/? man blog · j/k navigate</span>
          <span className="flex items-center gap-1.5">
            <span className="size-1.5 rounded-full bg-primary animate-subtle-pulse" aria-hidden />
            static export
          </span>
        </footer>
      </div>

      {/* Modal slot — sibling of the dimmed frame, rendered in server HTML */}
      {isModal ? <div data-blog-modal-slot>{children}</div> : null}

      {/* Man-page help overlay */}
      {showMan && <ManPage />}
    </>
  )
}

export function BlogShell({
  posts,
  children,
}: {
  posts: PublishedSummary[]
  children: React.ReactNode
}) {
  return (
    <BlogShellProvider posts={posts}>
      <BlogShellChrome posts={posts}>{children}</BlogShellChrome>
    </BlogShellProvider>
  )
}
