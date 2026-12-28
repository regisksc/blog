"use client"

import { useCallback, useEffect, useRef } from "react"
import { createPortal } from "react-dom"
import { useBlogShell } from "./blog-shell-context"

const INDEX_KEYS = [
  ["j / k / ↑↓", "move selection"],
  ["enter / l / →", "open post"],
  ["/", "filter posts"],
  ["t", "cycle tag filter"],
  ["g / G", "top / bottom"],
  ["?", "this help"],
] as const

const POST_KEYS = [
  ["esc / q / h / ←", "close / back to list"],
  ["j / k / space", "scroll down / up / page"],
  ["gg / G", "top / bottom"],
  ["n / p", "next / previous post"],
  ["l / o / →", "open full reader page"],
  ["c", "copy link"],
  ["v", "view raw source"],
] as const

const COMMAND_KEYS = [
  ["+ / - / 0", "zoom in / out / reset"],
  [":", "open command bar"],
  [":zoom <85–135>", "set exact text zoom"],
  [":theme <name>", "green | amber | rose | cyan | violet"],
  [":light / :dark", "switch color mode"],
  [":open <slug>", "jump to a post"],
  [":home / :q", "portfolio / close"],
] as const

/**
 * `?` help overlay styled as a man page — BLOG(1). Esc or q closes.
 */
export function ManPage() {
  const { closeMan } = useBlogShell()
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
        className="blog-man flex h-[min(80vh,540px)] w-[min(100ch,92vw)] flex-col bg-background"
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
            /blog/ <span className="text-muted-foreground"># index</span>
            <br />
            /blog/&lt;slug&gt;/ <span className="text-muted-foreground"># modal post view</span>
            <br />
            /blog/&lt;slug&gt;/read/ <span className="text-muted-foreground"># full reader</span>
          </p>

          <h2 className="mt-5 text-base font-bold text-primary">KEYS — INDEX</h2>
          <div className="pl-6">
            {INDEX_KEYS.map(([k, desc]) => (
              <div key={k} className="flex gap-6">
                <span className="w-36 shrink-0 font-bold text-foreground">{k}</span>
                <span className="text-foreground/80">{desc}</span>
              </div>
            ))}
          </div>

          <h2 className="mt-5 text-base font-bold text-primary">KEYS — POST</h2>
          <div className="pl-6">
            {POST_KEYS.map(([k, desc]) => (
              <div key={k} className="flex gap-6">
                <span className="w-36 shrink-0 font-bold text-foreground">{k}</span>
                <span className="text-foreground/80">{desc}</span>
              </div>
            ))}
          </div>

          <h2 className="mt-5 text-base font-bold text-primary">ZOOM &amp; COMMANDS</h2>
          <div className="pl-6">
            {COMMAND_KEYS.map(([k, desc]) => (
              <div key={k} className="flex gap-6">
                <span className="w-36 shrink-0 font-bold text-foreground">{k}</span>
                <span className="text-foreground/80">{desc}</span>
              </div>
            ))}
          </div>

          <p className="mt-6 text-center text-muted-foreground">Regis Kian · 2026</p>
        </div>
      </div>
    </div>,
    document.body
  )
}
