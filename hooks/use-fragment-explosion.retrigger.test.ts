import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { FragmentExplosionProvider } from "@/lib/providers/fragment-explosion"
import { useFragmentExplosion } from "./use-fragment-explosion"

describe("useFragmentExplosion re-trigger guard", () => {
  afterEach(() => {
    vi.useRealTimers()
    document.body.className = ""
    document.body.querySelectorAll(".fragmenting-flash-overlay").forEach((n) => n.remove())
  })

  it("returns false when triggered too soon after a previous trigger", () => {
    vi.useFakeTimers()
    const el = document.createElement("div")
    document.body.appendChild(el)
    const contentRef = { current: el }
    const { result, unmount } = renderHook(() => useFragmentExplosion(contentRef), {
      wrapper: FragmentExplosionProvider,
    })
    let first: boolean | null = null
    let second: boolean | null = null
    act(() => { first = result.current.trigger() })
    act(() => { second = result.current.trigger() })
    expect(first).toBe(true)
    expect(second).toBe(false)
    unmount()
    el.remove()
  })
})
