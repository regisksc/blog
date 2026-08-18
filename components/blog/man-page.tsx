"use client"

import { useCallback, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { useBlogShell } from "./blog-shell-context"

/**
 * `?` help overlay styled as a man page — BLOG(1). The delight centerpiece:
 * NAME / SYNOPSIS / KEYS, rendered like `man` output. Esc or q closes.
 */
export function ManPage() {
  const { closeMan, openSlug } = useBlogShell()
  const panelRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    closeRef.current?.focus()
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" || event.key === "q") closeMan()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [closeMan])

  const onBackdrop = useCallback(
    (event: React.MouseEvent) => {
      if (event.target === event.currentTarget) closeMan()
    },
    [closeMan]
  )

  const keys = openSlug
    ? [
        ["esc :q h ←", "", "close / back to list"],
        ["j / k / space / ↑↓", "", "scroll down / up / page"],
        ["gg / G", "", "top / bottom"],
        ["n / p", "", "next / previous post"],
        ["l / o / →", "", "open full page"],
        ["c", "", "copy link"],
        ["v", "", "view raw markdown"],
        ["?", "", "this help"],
      ]
    : [
        ["j / k / ↑↓", "", "move selection"],
        ["enter / l / →", "", "open post"],
        ["/", "", "filter posts"],
        ["t", "", "cycle tag filter"],
        ["g / G", "", "top / bottom"],
        ["?", "", "this help"],
      ]

  return createPortal(
    <div
      className="blog-man-backdrop fixed inset-0 z-[10200] flex items-center justify-center bg-black/60 p-2 sm:p-6"
      onMouseDown={onBackdrop}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-label="BLOG(1) manual page"
        className="blog-man flex h-[min(80vh,520px)] w-[min(100ch,92vw)] flex-col bg-background"
      >
        <header className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b border-border bg-primary px-3 font-mono text-xs font-bold text-black">
          <span>BLOG(1)  User Manuals  BLOG(1)</span>
          <button
            ref={closeRef}
            type="button"
            className="shrink-0 text-black/80 underline decoration-dotted underline-offset-2 hover:text-black focus:outline focus:outline-1 focus:outline-black"
            onClick={closeMan}
          >
            :q
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4 font-mono text-sm leading-7 terminal-scrollbar sm:px-6">
          <p className="text-center font-bold text-foreground">BLOG(1) — THE BLOG MANUAL</p>

          <h2 className="mt-5 text-base font-bold text-primary">NAME</h2>
          <p className="pl-6 text-foreground">
            blog — Regis Kian&apos;s changelog of things learned
          </p>

          <h2 className="mt-5 text-base font-bold text-primary">SYNOPSIS</h2>
          <p className="pl-6 text-foreground">
            /blog <span className="text-muted-foreground"># open the index</span>
            <br />
            /blog/&lt;slug&gt; <span className="text-muted-foreground"># a single post</span>
            <br />
            ? <span className="text-muted-foreground"># this manual</span>
          </p>

          <h2 className="mt-5 text-base font-bold text-primary">KEYS — INDEX</h2>
          <div className="pl-6">
            {keys.map(([k, , desc]) => (
              <div key={k} className="flex gap-6">
                <span className="w-24 shrink-0 font-bold text-foreground">{k}</span>
                <span className="text-foreground/80">{desc}</span>
              </div>
            ))}
          </div>

          <h2 className="mt-5 text-base font-bold text-primary">KEYS — POST</h2>
          <div className="pl-6">
            <div className="flex gap-6">
              <span className="w-24 shrink-0 font-bold text-foreground">esc / :q</span>
              <span className="text-foreground/80">close post</span>
            </div>
            <div className="flex gap-6">
              <span className="w-24 shrink-0 font-bold text-foreground">h</span>
              <span className="text-foreground/80">back to list</span>
            </div>
            <div className="flex gap-6">
              <span className="w-24 shrink-0 font-bold text-foreground">n / p</span>
              <span className="text-foreground/80">next / previous post</span>
            </div>
            <div className="flex gap-6">
              <span className="w-24 shrink-0 font-bold text-foreground">l / o</span>
              <span className="text-foreground/80">open full page</span>
            </div>
            <div className="flex gap-6">
              <span className="w-24 shrink-0 font-bold text-foreground">c</span>
              <span className="text-foreground/80">copy link</span>
            </div>
            <div className="flex gap-6">
              <span className="w-24 shrink-0 font-bold text-foreground">v</span>
              <span className="text-foreground/80">view raw markdown</span>
            </div>
          </div>

          <h2 className="mt-5 text-base font-bold text-primary">ENVIRONMENT</h2>
          <p className="pl-6 text-foreground/80">
            content is markdown + yaml frontmatter, git-stored, rendered at build time.
          </p>

          <h2 className="mt-5 text-base font-bold text-primary">BUGS</h2>
          <p className="pl-6 text-foreground/80">
            none known. pull requests welcome.
          </p>

          <p className="mt-6 text-center text-muted-foreground">Regis Kian · 2026</p>
        </div>
      </div>
    </div>,
    document.body
  )
}