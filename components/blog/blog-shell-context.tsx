"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import type { PublishedPost } from "@/lib/blog/types"

const SCROLL_KEY_PREFIX = "blog:scroll:"
const READ_KEY_PREFIX = "blog:read:"
const INDEX_SCROLL_KEY = "blog:index-scroll"

interface BlogShellValue {
  posts: PublishedPost[]
  /** slug of the post currently open in the modal (null = closed) */
  openSlug: string | null
  showMan: boolean
  /** opens a post: pushState + focus + scroll restore */
  openPost: (slug: string, originEl?: HTMLElement | null) => void
  /** closes the modal: history.back() when we pushed, so popstate stays canonical */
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

/** Keep a lightweight vim-style "read" marker: `+` until a post is finished. */
const readSet = new Set<string>()

export function BlogShellProvider({
  posts,
  children,
}: {
  posts: PublishedPost[]
  children: React.ReactNode
}) {
  const [openSlug, setOpenSlug] = useState<string | null>(null)
  const [showMan, setShowMan] = useState(false)
  const [readSlugs, setReadSlugs] = useState<Set<string>>(() => new Set(readSet))
  const returnFocusRef = useRef<HTMLElement | null>(null)
  const openSlugRef = useRef<string | null>(null)

  // Replacement-based URL sync: the first open from the list pushes ONE entry
  // (list → post), and any in-modal navigation (prev/next) REPLACES it, so
  // the stack stays [list, current-post]. :q / back always lands on the list.
  const openPost = useCallback((slug: string, originEl?: HTMLElement | null) => {
    if (originEl) returnFocusRef.current = originEl
    const fromList = openSlugRef.current === null
    setOpenSlug(slug)
    openSlugRef.current = slug
    if (fromList) {
      history.pushState({ slug }, "", `/blog/${slug}`)
    } else {
      history.replaceState({ slug }, "", `/blog/${slug}`)
    }
  }, [])

  const closePost = useCallback(() => {
    if (typeof history.state?.slug === "string") {
      history.back()
    } else {
      setOpenSlug(null)
      openSlugRef.current = null
    }
  }, [])

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const slug = (event.state as { slug?: string } | null)?.slug ?? null
      setOpenSlug(slug)
      openSlugRef.current = slug
    }
    window.addEventListener("popstate", onPopState)
    return () => window.removeEventListener("popstate", onPopState)
  }, [])

  // Hydrate persisted read markers after mount so SSR and hydration match.
  useEffect(() => {
    const hydrated: string[] = []
    for (const post of posts) {
      try {
        if (sessionStorage.getItem(`${READ_KEY_PREFIX}${post.slug}`) === "1") {
          readSet.add(post.slug)
          hydrated.push(post.slug)
        }
      } catch {
        break
      }
    }
    if (hydrated.length === 0) return
    setReadSlugs((prev) => {
      let next: Set<string> | null = null
      for (const slug of hydrated) {
        if (!prev.has(slug)) {
          if (!next) next = new Set(prev)
          next.add(slug)
        }
      }
      return next ?? prev
    })
  }, [posts])

  // Scroll lock on the index body while a post is open; restore index scroll.
  useEffect(() => {
    const scrollEl = document.querySelector<HTMLElement>("[data-blog-scroll]")
    const frame = document.querySelector<HTMLElement>("[data-blog-frame]")
    if (openSlug) {
      try {
        sessionStorage.setItem(INDEX_SCROLL_KEY, String(scrollEl?.scrollTop ?? 0))
      } catch {
        // storage unavailable
      }
      if (scrollEl) scrollEl.style.overflow = "hidden"
      if (frame) frame.setAttribute("inert", "")
    } else {
      if (scrollEl) scrollEl.style.overflow = ""
      if (frame) frame.removeAttribute("inert")
      let saved = 0
      try {
        saved = Number(sessionStorage.getItem(INDEX_SCROLL_KEY) ?? "0")
      } catch {
        saved = 0
      }
      if (saved > 0 && scrollEl) scrollEl.scrollTop = saved
      // Return focus to the originating row after close.
      if (returnFocusRef.current) {
        returnFocusRef.current.focus()
        returnFocusRef.current = null
      }
    }
  }, [openSlug])

  const savePostScroll = useCallback((slug: string, top: number) => {
    try {
      sessionStorage.setItem(`${SCROLL_KEY_PREFIX}${slug}`, String(top))
    } catch {
      // storage unavailable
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
    readSet.add(slug)
    try {
      sessionStorage.setItem(`${READ_KEY_PREFIX}${slug}`, "1")
    } catch {
      // storage unavailable
    }
    setReadSlugs((prev) => {
      if (prev.has(slug)) return prev
      const next = new Set(prev)
      next.add(slug)
      return next
    })
  }, [])

  const isRead = useCallback((slug: string) => readSlugs.has(slug), [readSlugs])

  const openMan = useCallback(() => setShowMan(true), [])
  const closeMan = useCallback(() => setShowMan(false), [])
  // Global `?` in the index opens the man page; Esc closes it.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (showMan && (event.key === "Escape" || event.key === "q")) {
        setShowMan(false)
        return
      }
      if (!showMan && event.key === "?" && !openSlug) {
        // don't hijack when the search input is focused
        const tag = (event.target as HTMLElement | null)?.tagName
        if (tag === "INPUT" || tag === "TEXTAREA") return
        setShowMan(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [showMan, openSlug])

  const value: BlogShellValue = {
    posts,
    openSlug,
    showMan,
    openPost,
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