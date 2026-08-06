import type { Metadata, Viewport } from "next"
import Link from "next/link"

export const metadata: Metadata = {
  title: "Blog — Regis Kian",
  description:
    "A changelog of what I'm learning: mobile engineering, offline-first architecture, and the occasional meta note.",
}

export const viewport: Viewport = {
  themeColor: "#0f1210",
}

/**
 * Blog surface layout — a full-viewport terminal window frame. The root layout
 * pins `body { overflow: hidden }` for the portfolio REPL, so this layout owns
 * scrolling: the window body is an `h-dvh` flex column whose middle region
 * scrolls (document-style scroll for anchors, TOC, keyboard nav, print).
 *
 * The frame (title bar + status bar) fills the viewport so the surface reads
 * as an intentional terminal window — not a centered column lost in a void.
 */
export default function BlogLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="blog-frame flex h-dvh w-screen flex-col overflow-hidden bg-background font-sans text-foreground">
      {/* Title bar — win95 window chrome, primary-accented like the post modal */}
      <header className="flex min-h-10 shrink-0 items-center justify-between gap-3 border-b-2 border-black bg-primary px-3 text-black">
        <h1 className="truncate font-mono text-sm font-bold">
          <span aria-hidden>regis@dev</span>
          <span aria-hidden className="mx-1 opacity-70">~</span>
          <span aria-hidden className="text-black/70">❯</span> blog
        </h1>
        <Link
          href="/"
          className="win95-button grid size-7 shrink-0 place-items-center text-lg font-black leading-none text-black focus:outline-2 focus:outline-offset-1 focus:outline-black"
          aria-label="Close blog window (back to portfolio)"
        >
          ×
        </Link>
      </header>

      {/* Scrollable body — owns the document scroll */}
      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden terminal-scrollbar">
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10">{children}</div>
      </div>

      {/* Status bar */}
      <footer className="flex shrink-0 items-center justify-between gap-3 border-t border-border bg-card px-4 py-2 font-mono text-xs text-muted-foreground">
        <span>
          <span className="text-primary">$</span> regis.isroot.in/blog
        </span>
        <span className="hidden sm:inline opacity-60">
          a changelog of things i&apos;ve learned
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-1.5 rounded-full bg-primary animate-subtle-pulse" aria-hidden />
          static export
        </span>
      </footer>
    </div>
  )
}
