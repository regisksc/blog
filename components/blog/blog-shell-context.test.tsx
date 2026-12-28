import { act, render, screen } from "@testing-library/react"
import { renderToString } from "react-dom/server"
import { afterEach, describe, expect, it, vi } from "vitest"
import type { PublishedSummary } from "@/lib/blog/types"

vi.mock("next/navigation", () => ({
  useSelectedLayoutSegments: () => [],
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
}))

vi.mock("@/hooks/use-reduced-motion", () => ({
  useReducedMotion: () => false,
}))

import { BlogShellProvider, useBlogShell } from "./blog-shell-context"

function makePost(slug: string): PublishedSummary {
  return {
    id: slug,
    slug,
    title: `Post ${slug}`,
    excerpt: "Excerpt",
    status: "published",
    publishedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    tags: ["test"],
    readingTime: 1,
    authors: ["Regis Kian"],
    toc: [],
    wordCount: 10,
  }
}

function SsrProbe({ slug }: { slug: string }) {
  const { isRead } = useBlogShell()
  return <span data-testid="read">{String(isRead(slug))}</span>
}

function Probe({ slug }: { slug: string }) {
  const { isRead, markRead, savePostScroll, getPostScroll } = useBlogShell()
  return (
    <div>
      <span data-testid="read">{String(isRead(slug))}</span>
      <span data-testid="scroll">{String(getPostScroll(slug))}</span>
      <button type="button" onClick={() => markRead(slug)}>mark</button>
      <button type="button" onClick={() => savePostScroll(slug, 42)}>save</button>
    </div>
  )
}

describe("BlogShellProvider read state and storage safety", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
    sessionStorage.clear()
  })

  it("does not read sessionStorage during SSR render", () => {
    const getItem = vi.fn(() => {
      throw new Error("storage unavailable")
    })
    const post = makePost("ssr-safe-post")
    vi.stubGlobal("sessionStorage", { getItem, setItem: vi.fn() })

    const html = renderToString(
      <BlogShellProvider posts={[post]}>
        <SsrProbe slug={post.slug} />
      </BlogShellProvider>
    )

    expect(html).toContain(">false<")
    expect(getItem).not.toHaveBeenCalled()
  })

  it("swallows storage errors on read, write, and scroll helpers", () => {
    const post = makePost("throwing-storage-post")
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked")
    })
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked")
    })

    render(
      <BlogShellProvider posts={[post]}>
        <Probe slug={post.slug} />
      </BlogShellProvider>
    )

    expect(screen.getByTestId("read").textContent).toBe("false")
    expect(screen.getByTestId("scroll").textContent).toBe("0")
    act(() => {
      screen.getByText("save").click()
      screen.getByText("mark").click()
    })
    expect(screen.getByTestId("read").textContent).toBe("true")
  })

  it("hydrates stored read slugs after mount", () => {
    const post = makePost("hydrated-read-post")
    sessionStorage.setItem(`blog:read:${post.slug}`, "1")

    render(
      <BlogShellProvider posts={[post]}>
        <Probe slug={post.slug} />
      </BlogShellProvider>
    )

    expect(screen.getByTestId("read").textContent).toBe("true")
  })

  it("updates isRead reactively when markRead is called", () => {
    const post = makePost("reactive-read-post")

    render(
      <BlogShellProvider posts={[post]}>
        <Probe slug={post.slug} />
      </BlogShellProvider>
    )

    expect(screen.getByTestId("read").textContent).toBe("false")
    act(() => {
      screen.getByText("mark").click()
    })
    expect(screen.getByTestId("read").textContent).toBe("true")
    expect(sessionStorage.getItem(`blog:read:${post.slug}`)).toBe("1")
  })
})
