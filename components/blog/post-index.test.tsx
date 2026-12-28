import { act, fireEvent, render, screen } from "@testing-library/react"
import { beforeAll, describe, expect, it, vi } from "vitest"
import type { PublishedPost } from "@/lib/blog/types"
import { BlogShellProvider, useBlogShell } from "./blog-shell-context"
import { PostIndex } from "./post-index"

function ShellControls() {
  const { openPost, openMan, openSlug } = useBlogShell()
  return (
    <div>
      <button type="button" onClick={() => openPost("first")}>open-modal</button>
      <button type="button" onClick={() => openMan()}>open-man</button>
      <span data-testid="open-slug">{openSlug ?? ""}</span>
    </div>
  )
}

beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn()
})

const posts: PublishedPost[] = [
  {
    id: "first",
    slug: "first",
    title: "First Post",
    excerpt: "Alpha excerpt",
    status: "published",
    publishedAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    tags: ["alpha"],
    readingTime: 2,
    authors: ["Regis Kian"],
    toc: [],
    wordCount: 100,
    body: "First",
    html: "<p>First</p>",
  },
  {
    id: "second",
    slug: "second",
    title: "Second Post",
    excerpt: "Beta excerpt",
    status: "published",
    publishedAt: "2026-01-02T00:00:00.000Z",
    updatedAt: "2026-01-02T00:00:00.000Z",
    tags: ["beta"],
    readingTime: 3,
    authors: ["Regis Kian"],
    toc: [],
    wordCount: 150,
    body: "Second",
    html: "<p>Second</p>",
  },
]

describe("PostIndex keyboard shortcuts", () => {
  it("does not intercept t or ? while typing in the search input", () => {
    render(
      <BlogShellProvider posts={posts}>
        <PostIndex />
      </BlogShellProvider>
    )

    const input = screen.getByLabelText("Search posts")
    input.focus()

    const tEvent = new KeyboardEvent("keydown", { key: "t", bubbles: true, cancelable: true })
    const qEvent = new KeyboardEvent("keydown", { key: "?", bubbles: true, cancelable: true })
    input.dispatchEvent(tEvent)
    input.dispatchEvent(qEvent)

    expect(tEvent.defaultPrevented).toBe(false)
    expect(qEvent.defaultPrevented).toBe(false)
    expect(screen.getByText("2 posts")).toBeTruthy()
  })

  it("cycles tags when t is pressed outside the search input", () => {
    render(
      <BlogShellProvider posts={posts}>
        <PostIndex />
      </BlogShellProvider>
    )

    expect(screen.getByText("2 posts")).toBeTruthy()
    fireEvent.keyDown(window, { key: "t" })
    expect(screen.getByText("1 post")).toBeTruthy()
    expect(screen.getByText(/first\.md/)).toBeTruthy()
  })

  it("ignores index shortcuts while a post modal is open", () => {
    render(
      <BlogShellProvider posts={posts}>
        <ShellControls />
        <PostIndex />
      </BlogShellProvider>
    )

    act(() => {
      screen.getByText("open-modal").click()
    })

    for (const key of ["j", "k", "t", "/", "Enter"]) {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
      window.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(screen.getByText("2 posts")).toBeTruthy()
  })

  it("ignores index shortcuts while the man page is open", () => {
    render(
      <BlogShellProvider posts={posts}>
        <ShellControls />
        <PostIndex />
      </BlogShellProvider>
    )

    act(() => {
      screen.getByText("open-man").click()
    })

    for (const key of ["j", "k", "t", "/", "Enter"]) {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })
      window.dispatchEvent(event)
      expect(event.defaultPrevented).toBe(false)
    }
    expect(screen.getByTestId("open-slug").textContent).toBe("")
    expect(screen.getByText("2 posts")).toBeTruthy()
  })
})
