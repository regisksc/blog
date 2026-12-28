import { fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { PublishedSummary } from "@/lib/blog/types"

const navMocks = vi.hoisted(() => ({
  segments: ["post-one"] as string[],
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useSelectedLayoutSegments: () => navMocks.segments,
  useRouter: () => ({
    push: navMocks.push,
    replace: navMocks.replace,
    back: navMocks.back,
  }),
}))

import { BlogShellProvider } from "./blog-shell-context"
import { PostWindow } from "./post-window"

function makePost(slug: string, title: string): PublishedSummary {
  return {
    id: slug,
    slug,
    title,
    excerpt: `${title} excerpt`,
    status: "published",
    publishedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    tags: ["test"],
    readingTime: 2,
    authors: ["Regis Kian"],
    toc: [],
    wordCount: 100,
  }
}

describe("PostWindow scroll reset on post switch", () => {
  beforeEach(() => {
    navMocks.segments = ["post-one"]
    navMocks.push.mockReset()
    navMocks.replace.mockReset()
    navMocks.back.mockReset()
    sessionStorage.clear()
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0)
      return 0
    })
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      configurable: true,
      value: vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      })),
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  it("resets scrollTop to 0 when switching to an unscrolled post", () => {
    const posts = [makePost("post-one", "Post One"), makePost("post-two", "Post Two")]

    const { rerender } = render(
      <BlogShellProvider posts={posts}>
        <PostWindow summary={posts[0]} prev={null} next={posts[1]} source="Post One">
          <p>Post One</p>
        </PostWindow>
      </BlogShellProvider>
    )

    const dialog = screen.getByRole("dialog")
    const body = dialog.querySelector(".overflow-y-auto") as HTMLDivElement
    expect(body).not.toBeNull()

    Object.defineProperty(body, "scrollHeight", { value: 1000, configurable: true })
    Object.defineProperty(body, "clientHeight", { value: 200, configurable: true })
    body.scrollTop = 400
    fireEvent.scroll(body)
    expect(screen.getByText("-- 50% --")).toBeTruthy()

    navMocks.segments = ["post-two"]
    rerender(
      <BlogShellProvider posts={posts}>
        <PostWindow summary={posts[1]} prev={posts[0]} next={null} source="Post Two">
          <p>Post Two</p>
        </PostWindow>
      </BlogShellProvider>
    )

    expect(screen.getByText("post-two.md")).toBeTruthy()
    expect(body.scrollTop).toBe(0)
    expect(screen.getByText("-- 00% --")).toBeTruthy()
  })
})
