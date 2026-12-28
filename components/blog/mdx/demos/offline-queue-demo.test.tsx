import { act, fireEvent, render, screen } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { OfflineQueueDemo } from "./offline-queue-demo"

let mockReducedMotion = false

vi.mock("@/hooks/use-reduced-motion", () => ({
  useReducedMotion: () => mockReducedMotion,
}))

describe("OfflineQueueDemo", () => {
  beforeEach(() => {
    mockReducedMotion = false
    vi.useFakeTimers()
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it("wraps interactive controls in data-mdx-demo", () => {
    const { container } = render(<OfflineQueueDemo />)
    expect(container.querySelector("[data-mdx-demo]")).not.toBeNull()
  })

  it("queues mutations while offline and flushes them in order when toggled online", () => {
    render(<OfflineQueueDemo />)

    const toggle = screen.getByRole("button", { name: "Go online" })
    const enqueue = screen.getByRole("button", { name: "Enqueue mutation" })
    const flush = screen.getByRole("button", { name: "Flush queue" })

    expect(toggle).toHaveAttribute("aria-pressed", "false")
    expect(flush).toBeDisabled()

    fireEvent.click(enqueue)
    fireEvent.click(enqueue)

    expect(screen.getByText("pending (2)")).toBeInTheDocument()
    expect(screen.getByText("mutation #1 (queued)")).toBeInTheDocument()
    expect(screen.getByText("mutation #2 (queued)")).toBeInTheDocument()
    expect(screen.getByText("synced (0)")).toBeInTheDocument()

    // Toggle online -> begins sequential flush in FIFO order.
    fireEvent.click(toggle)
    expect(toggle).toHaveAttribute("aria-pressed", "true")
    expect(toggle).toHaveTextContent("Go offline")

    act(() => {
      vi.advanceTimersByTime(220)
    })
    expect(screen.getByText("pending (1)")).toBeInTheDocument()
    expect(screen.getByText("synced (1)")).toBeInTheDocument()
    expect(screen.getByText("✓ mutation #1")).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(220)
    })
    expect(screen.getByText("pending (0)")).toBeInTheDocument()
    expect(screen.getByText("synced (2)")).toBeInTheDocument()
    const syncedItems = screen
      .getByRole("list", { name: "Synced mutations" })
      .querySelectorAll("li")
    expect(Array.from(syncedItems).map((li) => li.textContent)).toEqual([
      "✓ mutation #1",
      "✓ mutation #2",
    ])
  })

  it("flushes immediately without timer stepping when reduced motion is enabled", () => {
    mockReducedMotion = true
    render(<OfflineQueueDemo />)

    fireEvent.click(screen.getByRole("button", { name: "Enqueue mutation" }))
    fireEvent.click(screen.getByRole("button", { name: "Enqueue mutation" }))
    fireEvent.click(screen.getByRole("button", { name: "Go online" }))

    expect(screen.getByText("pending (0)")).toBeInTheDocument()
    expect(screen.getByText("synced (2)")).toBeInTheDocument()
  })

  it("supports keyboard activation of native buttons", () => {
    render(<OfflineQueueDemo />)

    const enqueue = screen.getByRole("button", { name: "Enqueue mutation" })
    enqueue.focus()
    expect(enqueue).toHaveFocus()
    fireEvent.click(enqueue)
    expect(screen.getByText("pending (1)")).toBeInTheDocument()

    const toggle = screen.getByRole("button", { name: "Go online" })
    toggle.focus()
    expect(toggle).toHaveFocus()
    expect(toggle.tagName).toBe("BUTTON")
  })
})
