"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import { useBlogShell } from "./blog-shell-context"
import type { PublishedSummary } from "@/lib/blog/types"

const SCROLL_BLOCKS = 12

function isInteractiveTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (
    target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable
  ) {
    return true
  }
  return target.closest("[data-mdx-demo]") !== null
}

interface PostWindowProps {
  summary: PublishedSummary
  prev: PublishedSummary | null
  next: PublishedSummary | null
  source: string
  children: React.ReactNode
}

/**
 * The post modal — rendered directly in the server HTML inside BlogShell's
 * sibling modal slot (no portal, no two-phase hidden state).
 */
export function PostWindow({ summary, prev, next, source, children }: PostWindowProps) {
  const router = useRouter()
  const reducedMotion = useReducedMotion()
  const {
    showMan,
    commandBarOpen,
    zoomPercent,
    zoomIn,
    zoomOut,
    resetZoom,
    closePost,
    openMan,
    markRead,
    savePostScroll,
    getPostScroll,
  } = useBlogShell()

  const dialogRef = useRef<HTMLElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const [rawMode, setRawMode] = useState(false)
  const [copied, setCopied] = useState(false)
  const [percent, setPercent] = useState(0)

  // Reset transient state when switching posts via prev/next.
  useEffect(() => {
    setRawMode(false)
    setCopied(false)
    setPercent(0)
  }, [summary.slug])

  const copyLink = useCallback(() => {
    const url = `${window.location.origin}/blog/${summary.slug}/`
    const write = navigator.clipboard?.writeText
    if (typeof write !== "function") return
    write
      .call(navigator.clipboard, url)
      .then(() => {
        setCopied(true)
        setTimeout(() => setCopied(false), 1500)
      })
      .catch(() => {})
  }, [summary.slug])

  // Focus + focus trap + scroll restore + keyboard navigation.
  const gPressedAtRef = useRef(0)
  useEffect(() => {
    const dialog = dialogRef.current
    const restoreTop = getPostScroll(summary.slug)
    const raf = requestAnimationFrame(() => {
      const body = bodyRef.current
      if (body) {
        body.scrollTop = restoreTop > 0 ? restoreTop : 0
        const max = body.scrollHeight - body.clientHeight
        const pct = max > 0 ? Math.round((body.scrollTop / max) * 100) : 100
        setPercent(pct)
        if (pct >= 97) markRead(summary.slug)
      }
      if (!showMan) dialog?.focus()
    })

    const handleKeyDown = (event: KeyboardEvent) => {
      if (showMan || commandBarOpen) return
      const body = bodyRef.current
      if (event.key === "Escape") {
        event.preventDefault()
        closePost()
        return
      }
      if (event.key === "Tab") {
        const focusable = dialog?.querySelectorAll<HTMLElement>(
          "button, a[href], input, [tabindex]:not([tabindex='-1'])"
        )
        if (!focusable?.length) return
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        const active = document.activeElement
        const inDialog = Array.from(focusable).includes(active as HTMLElement)
        if (event.shiftKey && (active === first || !inDialog)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && (active === last || !inDialog)) {
          event.preventDefault()
          first.focus()
        }
        return
      }

      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isInteractiveTarget(event.target)) return
      // Let BlogShellProvider handle global zoom and command bar keys.
      if (
        event.key === "+" ||
        event.key === "=" ||
        event.key === "-" ||
        event.key === "_" ||
        event.key === "0" ||
        event.key === ":"
      ) {
        return
      }

      if (event.key === "q" || event.key === "h" || event.key === "ArrowLeft") {
        event.preventDefault()
        closePost()
        return
      }
      if (event.key === "?") {
        event.preventDefault()
        openMan()
        return
      }
      if (event.key === "l" || event.key === "ArrowRight" || event.key === "o") {
        event.preventDefault()
        router.push(`/blog/${summary.slug}/read/`)
        return
      }
      if (event.key === " ") {
        // Leave Space to native button/link activation.
        const el = event.target as HTMLElement | null
        if (el?.tagName === "BUTTON" || el?.tagName === "A") return
      }
      if (!body) return
      switch (event.key) {
        case "j":
        case "ArrowDown":
          event.preventDefault()
          body.scrollTop += 32
          break
        case "k":
        case "ArrowUp":
          event.preventDefault()
          body.scrollTop -= 32
          break
        case " ":
          event.preventDefault()
          body.scrollTop += body.clientHeight * 0.8
          break
        case "G":
          body.scrollTop = body.scrollHeight
          break
        case "g": {
          const now = Date.now()
          if (now - gPressedAtRef.current < 400) {
            body.scrollTop = 0
            gPressedAtRef.current = 0
          } else {
            gPressedAtRef.current = now
          }
          break
        }
        case "n":
          if (next) router.replace(`/blog/${next.slug}/`, { scroll: false })
          break
        case "p":
          if (prev) router.replace(`/blog/${prev.slug}/`, { scroll: false })
          break
        case "c":
          copyLink()
          break
        case "v":
          setRawMode((m) => !m)
          break
        default:
          break
      }
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      cancelAnimationFrame(raf)
    }
  }, [summary.slug, showMan, commandBarOpen, closePost, getPostScroll, markRead, next, prev, openMan, copyLink, router])

  // Scroll position → statusline readout + TUI scrollbar + read marker.
  const onBodyScroll = useCallback(() => {
    const body = bodyRef.current
    if (!body) return
    const max = body.scrollHeight - body.clientHeight
    const pct = max > 0 ? Math.round((body.scrollTop / max) * 100) : 100
    setPercent(pct)
    savePostScroll(summary.slug, body.scrollTop)
    if (pct >= 97) markRead(summary.slug)
  }, [summary.slug, savePostScroll, markRead])

  const activeBlock = Math.round((percent / 100) * SCROLL_BLOCKS)
  const overlayAnimClass = reducedMotion
    ? ""
    : "animate-in fade-in duration-200 motion-reduce:animate-none"
  const windowAnimClass = reducedMotion
    ? ""
    : "animate-in fade-in zoom-in-95 slide-in-from-bottom-1.5 duration-200 motion-reduce:animate-none"

  return (
    <div
      className={`blog-tui-overlay blog-tui-overlay-show fixed inset-0 z-[10100] flex items-center justify-center bg-black/60 p-2 sm:p-6 ${overlayAnimClass}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closePost()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-window-title"
        tabIndex={-1}
        className={`blog-tui-window blog-tui-window-show flex max-h-[92vh] w-[min(112ch,94vw)] flex-col bg-primary outline-none ${windowAnimClass}`}
      >
        {/* Titlebar — vim-buffer style: FILENAME, not the duplicated H1 */}
        <header className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b border-black/20 px-3 py-1 text-black">
          <h2 id="post-window-title" className="truncate font-mono text-sm font-bold">
            {summary.slug}.md
          </h2>
          <button
            type="button"
            className="shrink-0 font-mono text-sm font-bold text-black/80 underline decoration-dotted underline-offset-2 hover:text-black focus:outline focus:outline-1 focus:outline-black"
            onClick={closePost}
            aria-label="Close post (:q)"
          >
            [×] :q
          </button>
        </header>

        {/* Scrollable body */}
        <div
          ref={bodyRef}
          onScroll={onBodyScroll}
          className="min-h-0 flex-1 overflow-y-auto bg-background terminal-scrollbar"
        >
          <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-10">
            {rawMode ? <RawPost body={source} /> : children}
          </div>
        </div>

        {/* Inverted statusline — green bg, black mono, vim energy */}
        <footer className="relative flex shrink-0 items-center gap-3 border-t border-black/20 bg-[var(--primary)] px-3 py-1.5 font-mono text-[11px] font-medium text-black sm:text-xs">
          <span className="shrink-0">
            -- {String(percent).padStart(2, "0")}% --
          </span>
          <span className="hidden shrink-0 items-center gap-0.5 sm:flex" aria-hidden>
            {Array.from({ length: SCROLL_BLOCKS }, (_, i) => (
              <span key={i} className={i < activeBlock ? "text-black" : "text-black/25"}>
                ▐
              </span>
            ))}
          </span>
          <span className="mx-1 hidden shrink-0 opacity-50 sm:inline">·</span>
          {prev ? (
            <Link
              href={`/blog/${prev.slug}/`}
              replace
              scroll={false}
              className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]"
              title="[p]rev"
            >
              [p]rev
            </Link>
          ) : (
            <span className="shrink-0 opacity-40">[p]rev</span>
          )}
          {next ? (
            <Link
              href={`/blog/${next.slug}/`}
              replace
              scroll={false}
              className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]"
              title="[n]ext"
            >
              [n]ext
            </Link>
          ) : (
            <span className="shrink-0 opacity-40">[n]ext</span>
          )}
          <span className="mx-1 hidden shrink-0 opacity-50 sm:inline">·</span>
          <button
            type="button"
            className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]"
            onClick={copyLink}
            title="[c]opy link"
          >
            {copied ? "copied!" : "[c]opy link"}
          </button>
          <span className="mx-1 hidden shrink-0 opacity-50 sm:inline">·</span>
          <button
            type="button"
            className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]"
            onClick={() => setRawMode((m) => !m)}
            title="[v]iew .md"
          >
            [v]iew .md
          </button>
          <span className="mx-1 hidden shrink-0 opacity-50 sm:inline">·</span>
          <Link
            href={`/blog/${summary.slug}/read/`}
            className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]"
            title="open full page ↗"
          >
            ↗ full page
          </Link>
          <span className="flex-1" />
          <span className="hidden shrink-0 items-center gap-1 sm:inline-flex" role="group" aria-label="Post text zoom">
            <button
              type="button"
              onClick={zoomOut}
              aria-label="Zoom out"
              className="px-1 hover:bg-black hover:text-[var(--primary)]"
            >
              -
            </button>
            <button
              type="button"
              onClick={resetZoom}
              aria-label="Reset zoom"
              className="hover:bg-black hover:text-[var(--primary)]"
            >
              {zoomPercent}%
            </button>
            <button
              type="button"
              onClick={zoomIn}
              aria-label="Zoom in"
              className="px-1 hover:bg-black hover:text-[var(--primary)]"
            >
              +
            </button>
          </span>
          <span className="hidden shrink-0 opacity-60 md:inline">:q / h close</span>
        </footer>
      </section>
    </div>
  )
}

/** Raw markdown/MDX rendered as `cat` output with line numbers. */
function RawPost({ body }: { body: string }) {
  const lines = body.split("\n")
  return (
    <div className="font-mono text-sm leading-6">
      {lines.map((line, i) => (
        <div key={i} className="flex gap-4">
          <span className="w-8 shrink-0 select-none text-right text-muted-foreground/60">
            {i + 1}
          </span>
          <span className="whitespace-pre-wrap break-words text-foreground">{line || " "}</span>
        </div>
      ))}
    </div>
  )
}
