"use client"

import { useEffect, useState } from "react"
import { useReducedMotion } from "@/hooks/use-reduced-motion"

interface QueuedMutation {
  id: number
  label: string
}

interface DemoState {
  online: boolean
  flushing: boolean
  nextId: number
  pending: QueuedMutation[]
  synced: QueuedMutation[]
}

const INITIAL_STATE: DemoState = {
  online: false,
  flushing: false,
  nextId: 1,
  pending: [],
  synced: [],
}

const FLUSH_STEP_MS = 220

/**
 * Interactive offline mutation queue demo. Wrapped in `data-mdx-demo` so
 * PostWindow ignores navigation shortcuts while focus is inside the widget.
 * Zero network calls; flush stepping honors ADR 0003 via useReducedMotion().
 */
export function OfflineQueueDemo() {
  const reducedMotion = useReducedMotion()
  const [state, setState] = useState<DemoState>(INITIAL_STATE)

  const toggleOnline = () => {
    setState((prev) => {
      const nextOnline = !prev.online
      return {
        ...prev,
        online: nextOnline,
        flushing: nextOnline && prev.pending.length > 0,
      }
    })
  }

  const enqueue = () => {
    setState((prev) => {
      const item: QueuedMutation = {
        id: prev.nextId,
        label: `mutation #${prev.nextId}`,
      }
      return {
        ...prev,
        nextId: prev.nextId + 1,
        pending: [...prev.pending, item],
        flushing: prev.online,
      }
    })
  }

  const flushQueue = () => {
    setState((prev) => {
      if (!prev.online || prev.pending.length === 0) return prev
      return { ...prev, flushing: true }
    })
  }

  useEffect(() => {
    if (!state.flushing || !state.online || state.pending.length === 0) return

    if (reducedMotion) {
      setState((prev) => {
        if (!prev.online || prev.pending.length === 0) {
          return prev.flushing ? { ...prev, flushing: false } : prev
        }
        return {
          ...prev,
          flushing: false,
          pending: [],
          synced: [...prev.synced, ...prev.pending],
        }
      })
      return
    }

    const timer = window.setTimeout(() => {
      setState((prev) => {
        if (!prev.online || prev.pending.length === 0) {
          return prev.flushing ? { ...prev, flushing: false } : prev
        }
        const [head, ...rest] = prev.pending
        return {
          ...prev,
          flushing: rest.length > 0,
          pending: rest,
          synced: [...prev.synced, head],
        }
      })
    }, FLUSH_STEP_MS)

    return () => window.clearTimeout(timer)
  }, [state.flushing, state.online, state.pending.length, reducedMotion])

  const activeItemId =
    state.flushing && state.online ? (state.pending[0]?.id ?? null) : null

  return (
    <section
      className="blog-demo"
      data-mdx-demo=""
      aria-label="Offline mutation queue demo"
    >
      <header className="blog-demo-header">
        <span className="blog-demo-title">demo: offline-queue</span>
        <span
          className="blog-demo-status"
          data-online={state.online ? "true" : "false"}
          aria-live="polite"
        >
          {state.online ? "● online" : "○ offline"}
        </span>
      </header>

      <div className="blog-demo-controls">
        <button
          type="button"
          className="blog-demo-btn"
          aria-pressed={state.online}
          onClick={toggleOnline}
        >
          {state.online ? "Go offline" : "Go online"}
        </button>
        <button
          type="button"
          className="blog-demo-btn"
          onClick={enqueue}
        >
          Enqueue mutation
        </button>
        <button
          type="button"
          className="blog-demo-btn"
          onClick={flushQueue}
          disabled={!state.online || state.pending.length === 0}
        >
          Flush queue
        </button>
      </div>

      <div className="blog-demo-panels">
        <div className="blog-demo-panel">
          <p className="blog-demo-panel-label">
            pending ({state.pending.length})
          </p>
          {state.pending.length === 0 ? (
            <p className="blog-demo-empty">queue empty</p>
          ) : (
            <ul className="blog-demo-list" aria-label="Pending mutations">
              {state.pending.map((item) => (
                <li
                  key={item.id}
                  className="blog-demo-item"
                  data-flushing={item.id === activeItemId ? "true" : undefined}
                >
                  {item.label}
                  {item.id === activeItemId ? " → syncing" : " (queued)"}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="blog-demo-panel">
          <p className="blog-demo-panel-label">
            synced ({state.synced.length})
          </p>
          {state.synced.length === 0 ? (
            <p className="blog-demo-empty">none flushed yet</p>
          ) : (
            <ul className="blog-demo-list" aria-label="Synced mutations">
              {state.synced.map((item) => (
                <li key={item.id} className="blog-demo-item blog-demo-item-synced">
                  ✓ {item.label}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  )
}
