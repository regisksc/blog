"use client"

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react"
import { createPortal } from "react-dom"
import { PostReader } from "./post-reader"
import type { BlogPost } from "@/lib/blog/types"

const ANIMATION_MS = 280
const NEXT_FRAME_MS = 16

interface PostWindowProps {
  post: BlogPost | null
  onClose: () => void
  returnFocusRef?: React.RefObject<HTMLElement | null>
}

/**
 * The post modal — the blog's primary reader surface. Conceptually borrowed
 * from the Itaú PDF window (portal, `inert`, Tab trap, Esc close, 280ms zoom,
 * win95 chrome) but renders the post as native semantic HTML, never a PDF.
 * When `post` is null the window is closed.
 */
export function PostWindow({ post, onClose, returnFocusRef }: PostWindowProps) {
  const dialogRef = useRef<HTMLElement>(null)
  const closeButtonRef = useRef<HTMLButtonElement>(null)
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const [titleBarColor, setTitleBarColor] = useState("#00aa00")

  const open = post !== null

  // Two visual states: visible = portal in DOM, show = at open position.
  const [visible, setVisible] = useState(false)
  const [show, setShow] = useState(false)

  useEffect(() => {
    if (open) {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current)
        closeTimerRef.current = null
      }
      setVisible(true)
      setShow(false)
    }
  }, [open])

  useLayoutEffect(() => {
    if (!visible) return
    setShow(false)
    const id = setTimeout(() => setShow(true), NEXT_FRAME_MS)
    return () => clearTimeout(id)
  }, [visible, open, post])

  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    }
  }, [])

  const requestClose = useCallback(() => {
    if (!visible || !show) return
    if (closeTimerRef.current) clearTimeout(closeTimerRef.current)
    setShow(false)
    closeTimerRef.current = setTimeout(() => {
      closeTimerRef.current = null
      setVisible(false)
      onClose()
    }, ANIMATION_MS)
  }, [visible, show, onClose])

  useEffect(() => {
    if (!open) return

    // Capture the element that had focus before the window opened, so focus
    // can be restored on close even when no explicit returnFocusRef is given.
    const previouslyFocused =
      returnFocusRef?.current ?? (document.activeElement as HTMLElement | null)
    const scrollOwner = previouslyFocused?.closest<HTMLElement>("[role='log']")
    const appRoot = document.querySelector<HTMLElement>("[data-portfolio-root]")
    const blogScroll = document.querySelector<HTMLElement>(".blog-frame")
    const previousBodyOverflow = document.body.style.overflow
    // Save/restore each scroll container independently.
    const previousLogOverflow = scrollOwner?.style.overflow
    const previousBlogOverflow = blogScroll?.style.overflow
    document.body.style.overflow = "hidden"
    if (scrollOwner) scrollOwner.style.overflow = "hidden"
    if (blogScroll) blogScroll.style.overflow = "hidden"
    appRoot?.setAttribute("inert", "")
    const primary = getComputedStyle(document.documentElement).getPropertyValue("--primary").trim()
    setTitleBarColor(primary || "#00aa00")
    closeButtonRef.current?.focus()

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        requestClose()
        return
      }
      if (event.key !== "Tab") return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>("button, a[href], [tabindex]")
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
    }

    window.addEventListener("keydown", handleKeyDown)
    return () => {
      window.removeEventListener("keydown", handleKeyDown)
      document.body.style.overflow = previousBodyOverflow
      if (scrollOwner) scrollOwner.style.overflow = previousLogOverflow ?? ""
      if (blogScroll) blogScroll.style.overflow = previousBlogOverflow ?? ""
      appRoot?.removeAttribute("inert")
      previouslyFocused?.focus()
    }
  }, [open, requestClose, returnFocusRef])

  if (!visible || !post) return null

  return createPortal(
    <div
      className={`pdf-overlay fixed inset-0 z-[10100] flex items-center justify-center bg-black/45 p-2 sm:p-6 ${show ? "pdf-overlay-show" : ""}`}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) requestClose()
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="post-window-title"
        className={`pdf-window win95-window flex h-[calc(95dvh-1rem)] w-[95%] max-w-[68.4rem] flex-col ${show ? "pdf-window-show" : ""}`}
      >
        <header
          className="flex min-h-9 items-center justify-between gap-3 px-1.5 py-1 text-black"
          style={{ backgroundColor: titleBarColor }}
        >
          <h2 id="post-window-title" className="truncate font-mono text-sm font-bold sm:text-base">
            {post.title}
          </h2>
          <button
            ref={closeButtonRef}
            type="button"
            className="win95-button grid size-7 shrink-0 place-items-center text-lg font-black leading-none text-black focus:outline-2 focus:outline-offset-1 focus:outline-black"
            onClick={requestClose}
            aria-label="Close post"
          >
            ×
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto bg-background terminal-scrollbar">
          <div className="mx-auto max-w-3xl px-4 py-8 sm:px-8 sm:py-12">
            <PostReader post={post} />
          </div>
        </div>

        <footer className="flex items-center justify-between gap-3 bg-[#c0c0c0] px-2 py-1 font-mono text-[11px] text-black sm:text-xs">
          <span className="truncate">{post.slug}.md</span>
          <a className="shrink-0 underline underline-offset-2" href={`/blog/${post.slug}`} onClick={requestClose}>
            open full page
          </a>
        </footer>
      </section>
    </div>,
    document.body
  )
}