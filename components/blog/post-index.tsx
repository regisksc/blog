"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useBlogShell } from "./blog-shell-context"

function formatDate(iso?: string): string {
  if (!iso) return ""
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

/**
 * The blog index — a fuzzy-finder list of changelog rows. Rows are real
 * Next.js `<Link href="/blog/slug/">` links: plain left-click marks
 * `openedFromList` and lets Next soft-navigate; modifier clicks pass through
 * natively.
 */
export function PostIndex() {
  const router = useRouter()
  const { posts, mode, showMan, commandBarOpen, markOpenedFromList, isRead } = useBlogShell()
  const [query, setQuery] = useState("")
  const [activeTag, setActiveTag] = useState<string | null>(null)
  const [selected, setSelected] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const allTags = useMemo(() => [...new Set(posts.flatMap((p) => p.tags))].sort(), [posts])

  const filtered = useMemo(() => {
    return posts.filter((post) => {
      if (activeTag && !post.tags.includes(activeTag)) return false
      if (!query.trim()) return true
      const q = query.trim().toLowerCase()
      return (
        post.title.toLowerCase().includes(q) ||
        post.excerpt.toLowerCase().includes(q) ||
        post.tags.some((t) => t.includes(q))
      )
    })
  }, [posts, query, activeTag])

  // Keep selection in range when the list shrinks.
  useEffect(() => {
    if (selected >= filtered.length) setSelected(Math.max(0, filtered.length - 1))
  }, [filtered.length, selected])

  // Plain left-click records that we opened from the list; Next's Link navigates.
  const handleRowClick = useCallback(
    (event: React.MouseEvent<HTMLAnchorElement>) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
        return
      }
      markOpenedFromList(event.currentTarget)
    },
    [markOpenedFromList]
  )

  // Keyboard: j/k select, enter/l open, / filter, t cycle tags, g/G, ? help.
  useEffect(() => {
    if (mode !== "index" || showMan || commandBarOpen) return
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      const inInput =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.tagName === "SELECT" ||
        Boolean(target?.isContentEditable)
      if (event.key === "/" && !inInput) {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (event.key === "t" && !inInput) {
        event.preventDefault()
        if (allTags.length === 0) return
        const nextIndex = activeTag === null ? 0 : (allTags.indexOf(activeTag) + 1) % allTags.length
        setActiveTag(allTags[nextIndex])
        setSelected(0)
        return
      }
      if (event.key === "?") {
        if (!inInput) event.preventDefault()
        return
      }
      if (inInput || filtered.length === 0) return
      if (event.key === "j" || event.key === "ArrowDown") {
        event.preventDefault()
        setSelected((s) => Math.min(s + 1, filtered.length - 1))
      } else if (event.key === "k" || event.key === "ArrowUp") {
        event.preventDefault()
        setSelected((s) => Math.max(s - 1, 0))
      } else if (event.key === "g" && event.shiftKey === false) {
        event.preventDefault()
        setSelected(0)
      } else if (event.key === "G") {
        event.preventDefault()
        setSelected(filtered.length - 1)
      } else if (event.key === "Enter" || event.key === "l" || event.key === "ArrowRight") {
        event.preventDefault()
        const post = filtered[selected]
        if (post) {
          const origin = listRef.current?.querySelectorAll("a")[selected] as HTMLElement | null
          markOpenedFromList(origin)
          router.push(`/blog/${post.slug}/`, { scroll: false })
        }
      } else if (event.key === "ArrowLeft") {
        event.preventDefault()
      }
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [mode, showMan, commandBarOpen, filtered, selected, activeTag, allTags, markOpenedFromList, router])

  // Scroll the selected row into view.
  useEffect(() => {
    const row = listRef.current?.querySelectorAll("li")[selected]
    row?.scrollIntoView?.({ block: "nearest" })
  }, [selected])

  return (
    <div className="flex flex-col gap-6">
      <input
        ref={searchRef}
        type="search"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setSelected(0)
        }}
        placeholder="/ search posts…"
        aria-label="Search posts"
        className="w-full rounded-none border border-border bg-card px-3 py-2 font-mono text-sm text-foreground outline-none placeholder:text-muted-foreground focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary"
      />

      {allTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs" role="group" aria-label="Filter by tag">
          <button
            type="button"
            onClick={() => setActiveTag(null)}
            className={`transition-colors ${
              activeTag === null ? "text-primary" : "text-muted-foreground hover:text-primary"
            }`}
          >
            [all]
          </button>
          {allTags.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => {
                setActiveTag(activeTag === tag ? null : tag)
                setSelected(0)
              }}
              className={`transition-colors ${
                activeTag === tag ? "text-primary" : "text-muted-foreground hover:text-primary"
              }`}
            >
              [{tag}]
            </button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between font-mono text-xs text-muted-foreground">
        <span>{filtered.length} post{filtered.length === 1 ? "" : "s"}</span>
        {(query || activeTag) && (
          <button
            type="button"
            className="underline decoration-dotted underline-offset-2 hover:text-primary"
            onClick={() => {
              setQuery("")
              setActiveTag(null)
            }}
          >
            clear filters
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="border border-border bg-card px-4 py-10 text-center font-mono text-sm text-muted-foreground">
          <p>no posts matching</p>
          <button
            type="button"
            className="mt-2 underline decoration-dotted underline-offset-2 hover:text-primary"
            onClick={() => {
              setQuery("")
              setActiveTag(null)
            }}
          >
            clear filters
          </button>
        </div>
      ) : (
        <ul ref={listRef} className="divide-y divide-border border border-border bg-background/40">
          {filtered.map((post, index) => {
            const isSelected = index === selected
            const marker = isRead(post.slug) ? "" : " +"
            return (
              <li
                key={post.slug}
                className={`blog-row transition-colors ${
                  isSelected
                    ? "bg-primary text-primary-foreground"
                    : "text-foreground hover:bg-primary hover:text-primary-foreground"
                }`}
              >
                <Link
                  href={`/blog/${post.slug}/`}
                  scroll={false}
                  onClick={handleRowClick}
                  onFocus={() => setSelected(index)}
                  aria-current={isSelected ? "true" : undefined}
                  className="block w-full px-3 py-2.5 text-left font-mono focus:outline-none focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary"
                >
                  <span className="flex items-baseline gap-4">
                    <span className="w-4 shrink-0" aria-hidden>{isSelected ? ">" : " "}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">
                        {post.slug}.md{marker}
                      </span>
                    </span>
                    <span className="hidden shrink-0 text-xs opacity-70 sm:flex">
                      {post.tags.slice(0, 3).map((tag) => `#${tag}`).join(" ")}
                    </span>
                    <span className="hidden shrink-0 text-xs opacity-70 sm:inline">
                      {formatDate(post.publishedAt ?? post.updatedAt)}
                    </span>
                    <span className="shrink-0 text-xs opacity-70">{post.readingTime}m</span>
                  </span>
                  <span className={`blog-row-teaser ${isSelected ? "blog-row-teaser-open" : ""}`}>
                    <span className="blog-row-teaser-inner">
                      <span className="pl-8 pr-8 pt-1 text-xs leading-snug opacity-80">
                        {post.excerpt}
                      </span>
                    </span>
                  </span>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
