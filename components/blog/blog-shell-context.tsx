"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { useRouter, useSelectedLayoutSegments } from "next/navigation"
import type { PublishedSummary } from "@/lib/blog/types"

const SCROLL_KEY_PREFIX = "blog:scroll:"
const READ_KEY_PREFIX = "blog:read:"
const INDEX_SCROLL_KEY = "blog:index-scroll"

export type BlogShellMode = "index" | "modal" | "reader"

interface BlogShellValue {
  posts: PublishedSummary[]
  mode: BlogShellMode
  /** slug of the post currently open in the modal (null when not in modal mode) */
  openSlug: string | null
  /** slug from URL segments in modal or reader mode */
  activeSlug: string | null
  showMan: boolean
  /** Mark that the next navigation to a post modal originated from the index list */
  markOpenedFromList: (originEl?: HTMLElement | null) => void
  /** Closes the modal: router.back() when opened from the list, otherwise router.push("/blog/") */
  closePost: () => void
  openMan: () => void
  closeMan: () => void
  /** mark a post read (scrolled to bottom) */
  markRead: (slug: string) => void
  isRead: (slug: string) => boolean
  savePostScroll: (slug: string, top: number) => void
  getPostScroll: (slug: string) => number
}

const BlogShellContext = createContext<BlogShellValue | null>(null)

export function useBlogShell(): BlogShellValue {
  const value = useContext(BlogShellContext)
  if (!value) throw new Error("useBlogShell must be used inside <BlogShell>")
  return value
}

export function deriveBlogRouteState(segments: string[]): {
  mode: BlogShellMode
  openSlug: string | null
  activeSlug: string | null
} {
  if (segments.length === 0) {
    return { mode: "index", openSlug: null, activeSlug: null }
  }
  if (segments.length === 1) {
    return { mode: "modal", openSlug: segments[0], activeSlug: segments[0] }
  }
  if (segments.length === 2 && segments[1] === "read") {
    return { mode: "reader", openSlug: null, activeSlug: segments[0] }
  }
  // Any other nested segment shape falls through to route children (e.g. 404).
  return { mode: "reader", openSlug: null, activeSlug: null }
}

export function BlogShellProvider({
  posts,
  children,
}: {
  posts: PublishedSummary[]
  children: React.ReactNode
}) {
  const router = useRouter()
  const segments = useSelectedLayoutSegments()
  const { mode, openSlug: rawOpenSlug, activeSlug } = deriveBlogRouteState(segments)
  // Treat unknown single-segment slugs (e.g. 404) as non-modal so not-found renders in the scroll body.
  const openSlug =
    mode === "modal" && rawOpenSlug !== null && posts.some((p) => p.slug === rawOpenSlug)
      ? rawOpenSlug
      : null
  const effectiveMode: BlogShellMode =
    mode === "modal" && openSlug === null ? "index" : mode

  const [showMan, setShowMan] = useState(false)
  // Hydrate read markers after mount so SSR and initial client render match.
  const [readSlugs, setReadSlugs] = useState<ReadonlySet<string>>(() => new Set())
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const openedFromListRef = useRef(false)
  const prevModeRef = useRef<BlogShellMode>(mode)

  useEffect(() => {
    const next = new Set<string>()
    for (const post of posts) {
      try {
        if (sessionStorage.getItem(`${READ_KEY_PREFIX}${post.slug}`) === "1") {
          next.add(post.slug)
        }
      } catch {
        // Ignore storage errors (private mode / quota).
      }
    }
    if (next.size > 0) setReadSlugs(next)
  }, [posts])

  const markOpenedFromList = useCallback((originEl?: HTMLElement | null) => {
    openedFromListRef.current = true
    if (originEl) returnFocusRef.current = originEl
  }, [])

  const closePost = useCallback(() => {
    if (openedFromListRef.current) {
      openedFromListRef.current = false
      router.back()
    } else {
      router.push("/blog/", { scroll: false })
    }
  }, [router])

  // Clear openedFromList if the user lands back on the index via browser back/forward.
  useEffect(() => {
    if (mode === "index") {
      openedFromListRef.current = false
    }
  }, [mode])

  // Scroll lock on the index body while the modal is open; reset scroll on reader entry; restore index scroll on return.
  useEffect(() => {
    const scrollEl = document.querySelector<HTMLElement>("[data-blog-scroll]")
    const frame = document.querySelector<HTMLElement>("[data-blog-frame]")
    const prevMode = prevModeRef.current
    prevModeRef.current = effectiveMode

    if (effectiveMode === "modal") {
      if (prevMode === "index") {
        try {
          sessionStorage.setItem(INDEX_SCROLL_KEY, String(scrollEl?.scrollTop ?? 0))
        } catch {
          // Ignore storage errors.
        }
      }
      if (scrollEl) scrollEl.style.overflow = "hidden"
      if (frame) frame.setAttribute("inert", "")
    } else {
      if (scrollEl) scrollEl.style.overflow = ""
      if (frame) frame.removeAttribute("inert")
      if (effectiveMode === "reader" && prevMode !== "reader" && scrollEl) {
        scrollEl.scrollTop = 0
      } else if (effectiveMode === "index") {
        let saved = 0
        try {
          saved = Number(sessionStorage.getItem(INDEX_SCROLL_KEY) ?? "0")
        } catch {
          saved = 0
        }
        if (saved > 0 && scrollEl) scrollEl.scrollTop = saved
        if (returnFocusRef.current) {
          returnFocusRef.current.focus()
          returnFocusRef.current = null
        }
      }
    }
  }, [effectiveMode])

  const savePostScroll = useCallback((slug: string, top: number) => {
    try {
      sessionStorage.setItem(`${SCROLL_KEY_PREFIX}${slug}`, String(top))
    } catch {
      // Ignore storage errors.
    }
  }, [])

  const getPostScroll = useCallback((slug: string) => {
    try {
      return Number(sessionStorage.getItem(`${SCROLL_KEY_PREFIX}${slug}`) ?? "0")
    } catch {
      return 0
    }
  }, [])

  const markRead = useCallback((slug: string) => {
    setReadSlugs((prev) => {
      if (prev.has(slug)) return prev
      const next = new Set(prev)
      next.add(slug)
      return next
    })
    try {
      sessionStorage.setItem(`${READ_KEY_PREFIX}${slug}`, "1")
    } catch {
      // Ignore storage errors.
    }
  }, [])

  const isRead = useCallback(
    (slug: string) => readSlugs.has(slug),
    [readSlugs]
  )

  const openMan = useCallback(() => setShowMan(true), [])
  const closeMan = useCallback(() => setShowMan(false), [])

  // Global `?` opens the man page when no modal is handling keys; Esc/q closes it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (showMan && (event.key === "Escape" || event.key === "q")) {
        setShowMan(false)
        return
      }
      if (!showMan && event.key === "?" && !openSlug) {
        const target = event.target as HTMLElement | null
        if (
          target?.tagName === "INPUT" ||
          target?.tagName === "TEXTAREA" ||
          target?.tagName === "SELECT" ||
          target?.isContentEditable
        ) {
          return
        }
        setShowMan(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [showMan, openSlug])

  const value: BlogShellValue = {
    posts,
    mode,
    openSlug,
    activeSlug,
    showMan,
    markOpenedFromList,
    closePost,
    openMan,
    closeMan,
    markRead,
    isRead,
    savePostScroll,
    getPostScroll,
  }

  return <BlogShellContext.Provider value={value}>{children}</BlogShellContext.Provider>
}
