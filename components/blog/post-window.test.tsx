import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import type { PublishedPost } from "@/lib/blog/types"
import { BlogShellProvider, useBlogShell } from "./blog-shell-context"
import { PostWindow } from "./post-window"

function makePost(slug: string, title: string): PublishedPost {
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
    body: title,
    html: `<p>${title}</p>`,
  }
}

function Opener({ slug }: { slug: string }) {
  const { openPost } = useBlogShell()
  return (
    <button type="button" onClick={() => openPost(slug)}>
      open
    </button>
  )
}

describe("PostWindow scroll reset on post switch", () => {
  beforeEach(() => {
    sessionStorage.clear()
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((cb) => {
      cb(0)
      return 0
    })
  })

  afterEach(() => {
    vi.restoreAllMocks()
    sessionStorage.clear()
  })

  it("resets scrollTop to 0 when switching to an unscrolled post", () => {
    const posts = [makePost("post-one", "Post One"), makePost("post-two", "Post Two")]

    render(
      <BlogShellProvider posts={posts}>
        <Opener slug="post-one" />
        <PostWindow />
      </BlogShellProvider>
    )

    act(() => {
      screen.getByText("open").click()
    })

    const dialog = screen.getByRole("dialog")
    const body = dialog.querySelector(".overflow-y-auto") as HTMLDivElement
    expect(body).not.toBeNull()

    Object.defineProperty(body, "scrollHeight", { value: 1000, configurable: true })
    Object.defineProperty(body, "clientHeight", { value: 200, configurable: true })
    body.scrollTop = 400
    fireEvent.scroll(body)
    expect(screen.getByText("-- 50% --")).toBeTruthy()

    act(() => {
      fireEvent.keyDown(window, { key: "n" })
    })

    expect(screen.getByText("post-two.md")).toBeTruthy()
    expect(body.scrollTop).toBe(0)
    expect(screen.getByText("-- 00% --")).toBeTruthy()
  })
})
