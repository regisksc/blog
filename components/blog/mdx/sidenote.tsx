import { type ReactNode, useId } from "react"

export interface SidenoteProps {
  children: ReactNode
}

/**
 * Pure-CSS Tufte sidenote. Zero client JS — React's useId() runs on the
 * server to link the narrow-viewport checkbox toggle and label.
 */
export function Sidenote({ children }: SidenoteProps) {
  const id = useId()
  return (
    <span className="blog-sidenote">
      <input
        id={id}
        type="checkbox"
        className="blog-sidenote-toggle"
        aria-label="Toggle sidenote"
      />
      <label
        htmlFor={id}
        className="blog-sidenote-label"
        title="Toggle sidenote"
      />
      <span className="blog-sidenote-body" role="note">
        {children}
      </span>
    </span>
  )
}
