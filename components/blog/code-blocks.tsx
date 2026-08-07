"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Post-processes server-rendered prose: wraps each `.blog-prose pre` block
 * with a header row (`-- lang -- · [copy]`). The prose is passed as children
 * so the client effect can scan the real DOM after hydration. No pipeline
 * change needed — the markdown HTML is unchanged.
 */
export function CodeBlocks({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const pres = Array.from(root.querySelectorAll<HTMLPreElement>(".blog-prose pre"))
    pres.forEach((pre, index) => {
      if (pre.dataset.enhanced) return
      pre.dataset.enhanced = "true"

      const code = pre.querySelector("code")
      const langMatch = code?.className.match(/language-(\w+)/)
      const lang = langMatch?.[1] ?? "text"

      // Header row: `-- lang -- · [copy]` — same family as the statusline.
      const header = document.createElement("div")
      header.className = "blog-code-header"
      header.dataset.copyTarget = String(index)

      const langSpan = document.createElement("span")
      langSpan.className = "blog-code-lang"
      langSpan.textContent = `-- ${lang} --`
      header.appendChild(langSpan)

      const copyBtn = document.createElement("button")
      copyBtn.type = "button"
      copyBtn.className = "blog-code-copy"
      copyBtn.textContent = "[copy]"
      copyBtn.setAttribute("aria-label", `Copy code (${lang})`)
      copyBtn.addEventListener("click", () => {
        const text = code?.textContent ?? ""
        navigator.clipboard?.writeText(text).then(() => {
          setCopiedIndex(index)
        })
      })
      header.appendChild(copyBtn)

      pre.parentElement?.insertBefore(header, pre)
    })
  }, [])

  // Flip the copy label to "copied!" for 1.5s, then back.
  useEffect(() => {
    const root = rootRef.current
    if (copiedIndex === null || !root) return
    const header = root.querySelector<HTMLElement>(
      `.blog-code-header[data-copy-target="${copiedIndex}"]`
    )
    const btn = header?.querySelector(".blog-code-copy")
    if (!btn) return
    btn.textContent = "copied!"
    const t = setTimeout(() => {
      btn.textContent = "[copy]"
    }, 1500)
    return () => clearTimeout(t)
  }, [copiedIndex])

  return <div ref={rootRef}>{children}</div>
}