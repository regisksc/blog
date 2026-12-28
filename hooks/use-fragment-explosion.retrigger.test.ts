import { act, renderHook } from "@testing-library/react"
import { createElement, type ReactNode, type RefObject } from "react"
import { afterEach, describe, expect, it, vi } from "vitest"
import { FragmentExplosionProvider } from "@/lib/providers/fragment-explosion"
import { useFragmentExplosion } from "./use-fragment-explosion"

function wrapper({ children }: { children: ReactNode }) {
  return createElement(FragmentExplosionProvider, null, children)
}

describe("useFragmentExplosion re-trigger guard", () => {
  let root: HTMLDivElement | null = null

  afterEach(() => {
    vi.useRealTimers()
    document.body.className = ""
    document.body.querySelectorAll(".fragmenting-flash-overlay").forEach((n) => n.remove())
    root?.remove()
    root = null
  })

  it("returns false when triggered too soon after a previous trigger", () => {
    vi.useFakeTimers()
    root = document.createElement("div")
    document.body.appendChild(root)
    const contentRef: RefObject<HTMLDivElement | null> = { current: root }

    const { result } = renderHook(() => useFragmentExplosion(contentRef), { wrapper })
    let first: boolean | null = null
    let second: boolean | null = null
    act(() => { first = result.current.trigger() })
    act(() => { second = result.current.trigger() })
    expect(first).toBe(true)
    expect(second).toBe(false)
  })
})
