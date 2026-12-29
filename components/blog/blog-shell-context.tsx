"use client"

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react"
import { useRouter, useSelectedLayoutSegments } from "next/navigation"
import {
  clampZoom,
  DEFAULT_ZOOM,
  parseBlogCommand,
  stepZoom,
} from "@/lib/blog/commands"
import { applySiteTheme, readStoredTheme } from "@/lib/theme"
import type { Theme } from "@/lib/types"
import type { PublishedSummary } from "@/lib/blog/types"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

const SCROLL_KEY_PREFIX = "blog:scroll:"
const READ_KEY_PREFIX = "blog:read:"
const INDEX_SCROLL_KEY = "blog:index-scroll"
const ZOOM_KEY = "blog:zoom"
const HOME_FADE_MS = 240

export type BlogShellMode = "index" | "modal" | "reader"

export interface CommandFeedback {
  text: string
  isError: boolean
}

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
  /** Reading zoom percentage (85–135, default 100) */
  zoomPercent: number
  zoomIn: () => void
  zoomOut: () => void
  resetZoom: () => void
  setZoomPercent: (percent: number) => void
  /** Interactive vim-style `:` command bar */
  commandBarOpen: boolean
  openCommandBar: () => void
  closeCommandBar: () => void
  commandFeedback: CommandFeedback | null
  runBlogCommand: (raw: string) => void
  /** Smooth fade-out transition back to portfolio `/` */
  isLeaving: boolean
  navigateHome: () => void
  /** Site theme helpers synced with portfolio via localStorage */
  setSiteTheme: (theme: Theme) => void
  setSiteDark: (isDark: boolean) => void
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

function isEditableOrDemoTarget(target: EventTarget | null): boolean {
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

export function BlogShellProvider({
  posts,
  children,
}: {
  posts: PublishedSummary[]
  children: React.ReactNode
}) {
  const router = useRouter()
  const reducedMotion = useReducedMotion()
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
  const [commandBarOpen, setCommandBarOpen] = useState(false)
  const [commandFeedback, setCommandFeedback] = useState<CommandFeedback | null>(null)
  const [isLeaving, setIsLeaving] = useState(false)
  // Hydrate read markers and zoom after mount so SSR and initial client render match.
  const [readSlugs, setReadSlugs] = useState<ReadonlySet<string>>(() => new Set())
  const [zoomPercent, setZoomPercentState] = useState<number>(DEFAULT_ZOOM)
  const [siteThemeState, setSiteThemeState] = useState<{ theme: Theme; isDark: boolean } | null>(null)

  const returnFocusRef = useRef<HTMLElement | null>(null)
  const openedFromListRef = useRef(false)
  const prevModeRef = useRef<BlogShellMode>(effectiveMode)
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const homeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const leavingRef = useRef(false)

  // Hydrate read markers, zoom preference, and persisted theme/mode after mount.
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

    try {
      const savedZoom = sessionStorage.getItem(ZOOM_KEY)
      if (savedZoom !== null) {
        const parsed = Number(savedZoom)
        if (Number.isFinite(parsed)) setZoomPercentState(clampZoom(parsed))
      }
    } catch {
      // Ignore storage errors.
    }

    const stored = readStoredTheme()
    setSiteThemeState(stored)
    applySiteTheme(stored.theme, stored.isDark)
  }, [posts])

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
      if (homeTimerRef.current) clearTimeout(homeTimerRef.current)
    }
  }, [])

  const showFeedback = useCallback((text: string, isError = false) => {
    if (feedbackTimerRef.current) clearTimeout(feedbackTimerRef.current)
    setCommandFeedback({ text, isError })
    feedbackTimerRef.current = setTimeout(() => {
      setCommandFeedback(null)
    }, 2500)
  }, [])

  const persistZoom = useCallback((next: number) => {
    const clamped = clampZoom(next)
    setZoomPercentState(clamped)
    try {
      sessionStorage.setItem(ZOOM_KEY, String(clamped))
    } catch {
      // Ignore storage errors.
    }
    return clamped
  }, [])

  const setZoomPercent = useCallback(
    (percent: number) => {
      persistZoom(percent)
    },
    [persistZoom]
  )

  const zoomIn = useCallback(() => {
    setZoomPercentState((prev) => {
      const next = stepZoom(prev, "in")
      try {
        sessionStorage.setItem(ZOOM_KEY, String(next))
      } catch {
        // Ignore storage errors.
      }
      return next
    })
  }, [])

  const zoomOut = useCallback(() => {
    setZoomPercentState((prev) => {
      const next = stepZoom(prev, "out")
      try {
        sessionStorage.setItem(ZOOM_KEY, String(next))
      } catch {
        // Ignore storage errors.
      }
      return next
    })
  }, [])

  const resetZoom = useCallback(() => {
    persistZoom(DEFAULT_ZOOM)
  }, [persistZoom])

  const setSiteTheme = useCallback(
    (theme: Theme) => {
      const isDark = siteThemeState?.isDark ?? readStoredTheme().isDark
      setSiteThemeState({ theme, isDark })
      applySiteTheme(theme, isDark)
    },
    [siteThemeState]
  )

  const setSiteDark = useCallback(
    (isDark: boolean) => {
      const theme = siteThemeState?.theme ?? readStoredTheme().theme
      setSiteThemeState({ theme, isDark })
      applySiteTheme(theme, isDark)
    },
    [siteThemeState]
  )

  const navigateHome = useCallback(() => {
    if (leavingRef.current) return
    leavingRef.current = true
    setCommandBarOpen(false)
    setIsLeaving(true)
    if (reducedMotion) {
      router.push("/")
      return
    }
    homeTimerRef.current = setTimeout(() => {
      router.push("/")
    }, HOME_FADE_MS)
  }, [reducedMotion, router])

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
  const openCommandBar = useCallback(() => setCommandBarOpen(true), [])
  const closeCommandBar = useCallback(() => setCommandBarOpen(false), [])

  const runBlogCommand = useCallback(
    (raw: string) => {
      const action = parseBlogCommand(raw)
      switch (action.type) {
        case "zoom": {
          if (action.mode === "in") {
            const next = stepZoom(zoomPercent, "in")
            persistZoom(next)
            showFeedback(`zoom ${next}%`)
          } else if (action.mode === "out") {
            const next = stepZoom(zoomPercent, "out")
            persistZoom(next)
            showFeedback(`zoom ${next}%`)
          } else if (action.mode === "reset") {
            persistZoom(DEFAULT_ZOOM)
            showFeedback(`zoom ${DEFAULT_ZOOM}%`)
          } else if (action.mode === "set") {
            const next = persistZoom(action.percent)
            showFeedback(`zoom ${next}%`)
          }
          setCommandBarOpen(false)
          return
        }
        case "quit":
          setCommandBarOpen(false)
          if (openSlug) {
            closePost()
          } else if (effectiveMode === "reader") {
            router.push("/blog/", { scroll: false })
          } else {
            navigateHome()
          }
          return
        case "read": {
          const target = activeSlug ?? posts[0]?.slug
          setCommandBarOpen(false)
          if (target) {
            router.push(`/blog/${target}/read/`)
          } else {
            showFeedback("no posts available", true)
          }
          return
        }
        case "list":
          setCommandBarOpen(false)
          router.push("/blog/", { scroll: false })
          return
        case "home":
          navigateHome()
          return
        case "open": {
          const q = action.query.toLowerCase()
          const exact = posts.find((p) => p.slug.toLowerCase() === q)
          const partial =
            exact ??
            posts.find(
              (p) =>
                p.slug.toLowerCase().includes(q) ||
                p.title.toLowerCase().includes(q)
            )
          if (!partial) {
            showFeedback(`no post matching "${action.query}"`, true)
            return
          }
          setCommandBarOpen(false)
          if (effectiveMode === "reader") {
            router.push(`/blog/${partial.slug}/read/`)
          } else {
            markOpenedFromList()
            router.push(`/blog/${partial.slug}/`, { scroll: false })
          }
          return
        }
        case "next":
        case "prev": {
          if (!activeSlug) {
            showFeedback("open a post first", true)
            return
          }
          const idx = posts.findIndex((p) => p.slug === activeSlug)
          const target =
            action.type === "next"
              ? idx >= 0 && idx < posts.length - 1
                ? posts[idx + 1]
                : null
              : idx > 0
                ? posts[idx - 1]
                : null
          if (!target) {
            showFeedback(`no ${action.type} post`, true)
            return
          }
          setCommandBarOpen(false)
          const href =
            effectiveMode === "reader"
              ? `/blog/${target.slug}/read/`
              : `/blog/${target.slug}/`
          router.replace(href, { scroll: false })
          return
        }
        case "theme":
          setSiteTheme(action.theme)
          showFeedback(`theme ${action.theme}`)
          setCommandBarOpen(false)
          return
        case "mode":
          setSiteDark(action.isDark)
          showFeedback(action.isDark ? "dark mode" : "light mode")
          setCommandBarOpen(false)
          return
        case "help":
          setCommandBarOpen(false)
          setShowMan(true)
          return
        case "error":
          showFeedback(action.message, true)
          return
      }
    },
    [
      activeSlug,
      closePost,
      effectiveMode,
      markOpenedFromList,
      navigateHome,
      openSlug,
      persistZoom,
      posts,
      router,
      setSiteDark,
      setSiteTheme,
      showFeedback,
      zoomPercent,
    ]
  )

  // Global `?` (help), `+`/`=`/`-`/`_`/`0` (zoom), and `:` (command bar).
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (commandBarOpen) return
      if (showMan && (event.key === "Escape" || event.key === "q")) {
        setShowMan(false)
        return
      }
      if (showMan) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      if (isEditableOrDemoTarget(event.target)) return

      if (event.key === "?" && !openSlug) {
        setShowMan(true)
        return
      }
      if (event.key === "+" || event.key === "=") {
        event.preventDefault()
        zoomIn()
        return
      }
      if (event.key === "-" || event.key === "_") {
        event.preventDefault()
        zoomOut()
        return
      }
      if (event.key === "0") {
        event.preventDefault()
        resetZoom()
        return
      }
      if (event.key === ":") {
        event.preventDefault()
        setCommandBarOpen(true)
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [commandBarOpen, openSlug, resetZoom, showMan, zoomIn, zoomOut])

  const value: BlogShellValue = {
    posts,
    mode: effectiveMode,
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
    zoomPercent,
    zoomIn,
    zoomOut,
    resetZoom,
    setZoomPercent,
    commandBarOpen,
    openCommandBar,
    closeCommandBar,
    commandFeedback,
    runBlogCommand,
    isLeaving,
    navigateHome,
    setSiteTheme,
    setSiteDark,
  }

  return <BlogShellContext.Provider value={value}>{children}</BlogShellContext.Provider>
}
