"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { useBlogShell } from "./blog-shell-context"
import { PostReader } from "./post-reader"

const NEXT_FRAME_MS = 16
const SCROLL_BLOCKS = 12

/**
 * The post modal — the spine of the blog. URL-synced via pushState/popstate
 * in BlogShellProvider; the backdrop (index) is dimmed + inert while open so
 * exactly one control is live per state.
 *
 * TUI geometry: width `min(100ch, 92vw)`, height `min(86vh, content + chrome)`
 * — short post → short window that hugs its content; long post → internal
 * scroll with a `▐`-block scrollbar + a vim `-- 42% --` position readout.
 */
export function PostWindow() {
  const { posts, openSlug, closePost, openPost, openMan, markRead, savePostScroll, getPostScroll } =
    useBlogShell()

  const dialogRef = useRef<HTMLElement>(null)
  const bodyRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [visible, setVisible] = useState(false)
  const [show, setShow] = useState(false)
  const [rawMode, setRawMode] = useState(false)
  const [copied, setCopied] = useState(false)
  const [percent, setPercent] = useState(0)
  const [titleBarColor, setTitleBarColor] = useState("#00aa00")

  const post = posts.find((p) => p.slug === openSlug) ?? null
  const open = post !== null
  const idx = post ? posts.findIndex((p) => p.slug === post.slug) : -1
  const prev = idx > 0 ? posts[idx - 1] : null
  const next = idx >= 0 && idx < posts.length - 1 ? posts[idx + 1] : null

  // Visible vs "at open position" — portal mounts hidden, flips next frame so
  // the browser paints before the transition runs. ≤160ms, gated by motion.
  useEffect(() => {
    if (open) {
      setVisible(true)
      setShow(false)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!visible) return
    setShow(false)
    const id = setTimeout(() => setShow(true), NEXT_FRAME_MS)
    return () => clearTimeout(id)
  }, [visible, open, openSlug])

  const copyLink = useCallback(() => {
    if (!post) return
    const url = `${window.location.origin}/blog/${post.slug}`
    navigator.clipboard?.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }, [post])

  // Focus + focus trap + scroll restore + scroll save while open.
  const gPressedAtRef = useRef(0)
  useEffect(() => {
    if (!open || !visible || !post) return

    const dialog = dialogRef.current
    const restoreTop = getPostScroll(post.slug)
    setPercent(0)
    // Restore per-post scroll after paint (including resetting to 0), then focus the dialog.
    const raf = requestAnimationFrame(() => {
      const body = bodyRef.current
      if (body) {
        body.scrollTop = restoreTop
        const max = body.scrollHeight - body.clientHeight
        setPercent(restoreTop === 0 ? 0 : max > 0 ? Math.round((body.scrollTop / max) * 100) : 100)
      }
      dialog?.focus()
    })
    closeRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      const body = bodyRef.current
      if (event.key === "Escape" || event.key === "q") {
        event.preventDefault()
        closePost()
        return
      }
      if (event.key === "?") {
        event.preventDefault()
        openMan()
        return
      }
      if (event.key === "Tab") {
        const focusable = dialog?.querySelectorAll<HTMLElement>(
          "button, a[href], [tabindex]"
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
      // Vim h/l (and arrow parity): ←/h = back (close → list), →/l = enter (open as its own page).
      if (event.key === "h" || event.key === "ArrowLeft") {
        event.preventDefault()
        closePost()
        return
      }
      if (event.key === "l" || event.key === "ArrowRight") {
        event.preventDefault()
        if (post) window.location.href = `/blog/${post.slug}`
        return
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
          if (next) openPost(next.slug)
          break
        case "p":
          if (prev) openPost(prev.slug)
          break
        case "c":
          copyLink()
          break
        case "o":
          if (post) window.location.href = `/blog/${post.slug}`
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
  }, [open, visible, post, openSlug, closePost, getPostScroll, next, prev, openPost, openMan, copyLink])

  // Scroll position → statusline readout + TUI scrollbar + read marker.
  const onBodyScroll = useCallback(() => {
    const body = bodyRef.current
    if (!body || !post) return
    const max = body.scrollHeight - body.clientHeight
    const pct = max > 0 ? Math.round((body.scrollTop / max) * 100) : 100
    setPercent(pct)
    savePostScroll(post.slug, body.scrollTop)
    if (pct >= 97) markRead(post.slug)
  }, [post, savePostScroll, markRead])

  // Title bar color from the active theme token (like the Itaú modal).
  useEffect(() => {
    const primary = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()
    setTitleBarColor(primary || "#00aa00")
  }, [open])

  if (!visible || !post) return null

  const activeBlock = Math.round((percent / 100) * SCROLL_BLOCKS)

  return createPortal(
    <div
      className={`blog-tui-overlay fixed inset-0 z-[10100] flex items-center justify-center bg-black/60 p-2 sm:p-6 ${show ? "blog-tui-overlay-show" : ""}`}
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
        className={`blog-tui-window flex max-h-[92vh] w-[min(112ch,94vw)] flex-col ${show ? "blog-tui-window-show" : ""}`}
        style={{ backgroundColor: titleBarColor }}
      >
        {/* Titlebar — vim-buffer style: FILENAME, not the duplicated H1 */}
        <header className="flex min-h-9 shrink-0 items-center justify-between gap-3 border-b border-black/20 px-3 py-1 text-black">
          <h2 id="post-window-title" className="truncate font-mono text-sm font-bold">
            {post.slug}.md
          </h2>
          <button
            ref={closeRef}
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
            {rawMode ? (
              <RawPost body={post.body} />
            ) : (
              <PostReader post={post} />
            )}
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
            <button type="button" className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]" onClick={() => openPost(prev.slug)} title="[p]rev">
              [p]rev
            </button>
          ) : (
            <span className="shrink-0 opacity-40">[p]rev</span>
          )}
          {next ? (
            <button type="button" className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]" onClick={() => openPost(next.slug)} title="[n]ext">
              [n]ext
            </button>
          ) : (
            <span className="shrink-0 opacity-40">[n]ext</span>
          )}
          <span className="mx-1 hidden shrink-0 opacity-50 sm:inline">·</span>
          <button type="button" className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]" onClick={copyLink} title="[c]opy link">
            {copied ? "copied!" : "[c]opy link"}
          </button>
          <span className="mx-1 hidden shrink-0 opacity-50 sm:inline">·</span>
          <button type="button" className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]" onClick={() => setRawMode((m) => !m)} title="[v]iew .md">
            [v]iew .md
          </button>
          <span className="mx-1 hidden shrink-0 opacity-50 sm:inline">·</span>
          <a
            href={`/blog/${post.slug}`}
            target="_blank"
            rel="noreferrer"
            className="shrink-0 underline decoration-dotted underline-offset-2 hover:bg-black hover:text-[var(--primary)]"
            title="open full page ↗"
          >
            ↗ full page
          </a>
          <span className="flex-1" />
          <span className="shrink-0 opacity-60">:q / h close</span>
        </footer>
      </section>
    </div>,
    document.body
  )
}

/** Raw markdown rendered as `cat` output with line numbers. */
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