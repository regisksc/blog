import type { ReactNode } from "react"

export type CalloutType = "note" | "tip" | "warn" | "danger"

export interface CalloutProps {
  type?: CalloutType
  title?: string
  children: ReactNode
}

const CALLOUT_LABELS: Record<CalloutType, string> = {
  note: "NOTE",
  tip: "TIP",
  warn: "WARN",
  danger: "DANGER",
}

/**
 * Terminal-styled callout block. Server component with zero client JS.
 */
export function Callout({ type = "note", title, children }: CalloutProps) {
  return (
    <aside className="blog-callout" data-callout-type={type} role="note">
      <p className="blog-callout-label">
        <span aria-hidden="true">▎</span> {CALLOUT_LABELS[type]}
        {title ? <span className="blog-callout-title"> — {title}</span> : null}
      </p>
      <div className="blog-callout-body">{children}</div>
    </aside>
  )
}
