import { fireEvent, render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import type { PublishedSummary } from "@/lib/blog/types"

const navigationMocks = vi.hoisted(() => ({
  segments: [] as string[],
  push: vi.fn(),
  replace: vi.fn(),
  back: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  useSelectedLayoutSegments: () => navigationMocks.segments,
  useRouter: () => ({
    push: navigationMocks.push,
    replace: navigationMocks.replace,
    back: navigationMocks.back,
  }),
}))

import { BlogShell } from "./blog-shell"
import { PostWindow } from "./post-window"

const samplePost: PublishedSummary = {
  id: "hello-blog",
  slug: "hello-blog",
  title: "Hello, Terminal",
  excerpt: "A short note.",
  status: "published",
  publishedAt: "2026-01-01T00:00:00Z",
  updatedAt: "2026-01-01T00:00:00Z",
  tags: ["meta"],
  readingTime: 2,
  authors: ["Regis Kian"],
  toc: [],
  wordCount: 100,
}

describe("BlogShell mode switch", () => {
  beforeEach(() => {
    navigationMocks.segments = []
    navigationMocks.push.mockReset()
    navigationMocks.replace.mockReset()
    navigationMocks.back.mockReset()
    sessionStorage.clear()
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

  it("renders index mode when segments is empty", () => {
    navigationMocks.segments = []
    const { container } = render(
      <BlogShell posts={[samplePost]}>
        <div data-testid="route-child">child</div>
      </BlogShell>
    )

    const frame = container.querySelector("[data-blog-frame]")
    expect(frame).not.toBeNull()
    expect(frame?.classList.contains("blog-backdrop-dim")).toBe(false)
    expect(frame?.hasAttribute("inert")).toBe(false)
    expect(screen.getByText("hello-blog.md +")).toBeInTheDocument()
    expect(container.querySelector("[data-blog-modal-slot]")).toBeNull()
    expect(screen.queryByTestId("route-child")).toBeNull()
  })

  it("renders modal mode as a sibling outside the dimmed inert frame", () => {
    navigationMocks.segments = ["hello-blog"]
    const { container } = render(
      <BlogShell posts={[samplePost]}>
        <div data-testid="modal-child">modal body</div>
      </BlogShell>
    )

    const frame = container.querySelector("[data-blog-frame]")
    const modalSlot = container.querySelector("[data-blog-modal-slot]")
    const modalChild = screen.getByTestId("modal-child")

    expect(frame?.classList.contains("blog-backdrop-dim")).toBe(true)
    expect(frame?.hasAttribute("inert")).toBe(true)
    expect(modalSlot).not.toBeNull()
    expect(frame?.contains(modalSlot)).toBe(false)
    expect(modalSlot?.contains(modalChild)).toBe(true)
    expect(screen.getByText("less hello-blog.md")).toBeInTheDocument()
  })

  it("renders reader mode replacing the index inside the scroll body", () => {
    navigationMocks.segments = ["hello-blog", "read"]
    const { container } = render(
      <BlogShell posts={[samplePost]}>
        <article data-testid="reader-child">full page reader</article>
      </BlogShell>
    )

    const frame = container.querySelector("[data-blog-frame]")
    const scroll = container.querySelector("[data-blog-scroll]")
    const readerChild = screen.getByTestId("reader-child")

    expect(frame?.classList.contains("blog-backdrop-dim")).toBe(false)
    expect(frame?.hasAttribute("inert")).toBe(false)
    expect(container.querySelector("[data-blog-modal-slot]")).toBeNull()
    expect(scroll?.contains(readerChild)).toBe(true)
    expect(screen.queryByPlaceholderText("/ search posts…")).toBeNull()
  })

  it("ignores modal shortcut keys inside interactive controls and renders without a portal", () => {
    navigationMocks.segments = ["hello-blog"]
    const { container } = render(
      <BlogShell posts={[samplePost]}>
        <PostWindow summary={samplePost} prev={null} next={null} source="# Hello">
          <div data-mdx-demo>
            <input aria-label="Demo input" />
            <button type="button">Demo button</button>
          </div>
        </PostWindow>
      </BlogShell>
    )

    const modalSlot = container.querySelector("[data-blog-modal-slot]")
    const dialog = screen.getByRole("dialog")
    expect(modalSlot?.contains(dialog)).toBe(true)

    const input = screen.getByLabelText("Demo input")
    input.focus()
    fireEvent.keyDown(input, { key: "q" })
    fireEvent.keyDown(input, { key: "h" })
    fireEvent.keyDown(input, { key: "l" })
    fireEvent.keyDown(input, { key: "o" })
    expect(navigationMocks.push).not.toHaveBeenCalled()
    expect(navigationMocks.back).not.toHaveBeenCalled()

    const button = screen.getByRole("button", { name: "Demo button" })
    button.focus()
    fireEvent.keyDown(button, { key: "q" })
    fireEvent.keyDown(button, { key: "l" })
    expect(navigationMocks.push).not.toHaveBeenCalled()
    expect(navigationMocks.back).not.toHaveBeenCalled()

    // Outside interactive controls, `l` navigates to /blog/<slug>/read/.
    dialog.focus()
    fireEvent.keyDown(dialog, { key: "l" })
    expect(navigationMocks.push).toHaveBeenCalledWith("/blog/hello-blog/read/")
  })

  it("renders unknown single-segment slugs in the scroll body without dimming or modal slot", () => {
    navigationMocks.segments = ["missing-post"]
    const { container } = render(
      <BlogShell posts={[samplePost]}>
        <div data-testid="not-found">404 post not found</div>
      </BlogShell>
    )

    const frame = container.querySelector("[data-blog-frame]")
    const scroll = container.querySelector("[data-blog-scroll]")
    const notFoundEl = screen.getByTestId("not-found")

    expect(frame?.classList.contains("blog-backdrop-dim")).toBe(false)
    expect(frame?.hasAttribute("inert")).toBe(false)
    expect(container.querySelector("[data-blog-modal-slot]")).toBeNull()
    expect(scroll?.contains(notFoundEl)).toBe(true)
  })

  it("keeps shortcuts active on modal chrome buttons and ignores keys while ManPage is open", () => {
    navigationMocks.segments = ["hello-blog"]
    render(
      <BlogShell posts={[samplePost]}>
        <PostWindow summary={samplePost} prev={null} next={null} source="# Hello">
          <p>Body</p>
        </PostWindow>
      </BlogShell>
    )

    const copyBtn = screen.getByRole("button", { name: "[c]opy link" })
    copyBtn.focus()
    fireEvent.keyDown(copyBtn, { key: "l" })
    expect(navigationMocks.push).toHaveBeenCalledWith("/blog/hello-blog/read/")
    navigationMocks.push.mockClear()

    // Open ManPage via `?` and verify `Escape` / `q` closes ManPage only, not the post.
    const dialog = screen.getByRole("dialog")
    dialog.focus()
    fireEvent.keyDown(dialog, { key: "?" })
    expect(screen.getByRole("dialog", { name: "BLOG(1) manual page" })).toBeInTheDocument()

    fireEvent.keyDown(window, { key: "q" })
    expect(screen.queryByRole("dialog", { name: "BLOG(1) manual page" })).toBeNull()
    expect(navigationMocks.push).not.toHaveBeenCalled()
    expect(navigationMocks.back).not.toHaveBeenCalled()

    // Ctrl/Meta/Alt modified keys pass through to the browser (e.g. Ctrl+C copy, Ctrl+P print).
    fireEvent.keyDown(dialog, { key: "c", ctrlKey: true })
    fireEvent.keyDown(dialog, { key: "p", metaKey: true })
    fireEvent.keyDown(dialog, { key: "l", metaKey: true })
    expect(navigationMocks.push).not.toHaveBeenCalled()
    expect(navigationMocks.replace).not.toHaveBeenCalled()
  })

  it("supports text zoom via keyboard shortcuts and footer buttons", () => {
    navigationMocks.segments = []
    const { container } = render(
      <BlogShell posts={[samplePost]}>
        <div />
      </BlogShell>
    )

    const frame = container.querySelector("[data-blog-frame]") as HTMLElement
    expect(frame.style.getPropertyValue("--blog-zoom")).toBe("1")

    fireEvent.keyDown(window, { key: "+" })
    expect(frame.style.getPropertyValue("--blog-zoom")).toBe("1.1")
    expect(screen.getByRole("button", { name: "Reset zoom" })).toHaveTextContent("110%")

    fireEvent.click(screen.getByRole("button", { name: "Zoom in" }))
    expect(frame.style.getPropertyValue("--blog-zoom")).toBe("1.2")

    fireEvent.keyDown(window, { key: "-" })
    expect(frame.style.getPropertyValue("--blog-zoom")).toBe("1.1")

    fireEvent.keyDown(window, { key: "0" })
    expect(frame.style.getPropertyValue("--blog-zoom")).toBe("1")
    expect(screen.getByRole("button", { name: "Reset zoom" })).toHaveTextContent("100%")
  })

  it("opens the :command bar and runs zoom, theme, open, and error commands", () => {
    navigationMocks.segments = []
    const { container } = render(
      <BlogShell posts={[samplePost]}>
        <div />
      </BlogShell>
    )

    const frame = container.querySelector("[data-blog-frame]") as HTMLElement
    fireEvent.keyDown(window, { key: ":" })
    const input = screen.getByLabelText("Blog command")
    expect(input).toBeInTheDocument()

    // :zoom 120
    fireEvent.change(input, { target: { value: "zoom 120" } })
    fireEvent.submit(input.closest("form")!)
    expect(frame.style.getPropertyValue("--blog-zoom")).toBe("1.2")
    expect(screen.queryByLabelText("Blog command")).toBeNull()

    // :theme amber + :light
    fireEvent.keyDown(window, { key: ":" })
    const themeInput = screen.getByLabelText("Blog command")
    fireEvent.change(themeInput, { target: { value: "theme amber" } })
    fireEvent.submit(themeInput.closest("form")!)
    expect(document.documentElement.classList.contains("theme-amber")).toBe(true)

    fireEvent.keyDown(window, { key: ":" })
    const modeInput = screen.getByLabelText("Blog command")
    fireEvent.change(modeInput, { target: { value: "light" } })
    fireEvent.submit(modeInput.closest("form")!)
    expect(document.documentElement.classList.contains("light")).toBe(true)

    // Unknown command keeps the bar open and shows an error
    fireEvent.keyDown(window, { key: ":" })
    const badInput = screen.getByLabelText("Blog command")
    fireEvent.change(badInput, { target: { value: "boguscmd" } })
    fireEvent.submit(badInput.closest("form")!)
    expect(screen.getByLabelText("Blog command")).toBeInTheDocument()
    expect(screen.getByText(/unknown command: boguscmd/)).toBeInTheDocument()

    // :open hello-blog navigates to /blog/hello-blog/
    fireEvent.change(badInput, { target: { value: "open hello-blog" } })
    fireEvent.submit(badInput.closest("form")!)
    expect(navigationMocks.push).toHaveBeenCalledWith("/blog/hello-blog/", { scroll: false })
  })
})
