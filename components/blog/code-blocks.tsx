"use client"

import { useEffect, useRef, useState } from "react"

/**
 * Post-processes server-rendered prose: inserts a header row
 * (`-- lang -- · [copy]`) above each `.blog-prose pre` block. Re-runs when
 * children change and cleans up inserted headers/listeners on unmount or
 * navigation.
 */
export function CodeBlocks({ children }: { children: React.ReactNode }) {
  const rootRef = useRef<HTMLDivElement>(null)
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return

    const created: Array<{
      header: HTMLDivElement
      pre: HTMLPreElement
      btn: HTMLButtonElement
      onClick: () => void
    }> = []

    const pres = Array.from(root.querySelectorAll<HTMLPreElement>(".blog-prose pre"))
    pres.forEach((pre, index) => {
      if (pre.dataset.enhanced) return
      pre.dataset.enhanced = "true"

      const code = pre.querySelector("code")
      const langMatch = code?.className.match(/language-(\w+)/)
      const lang = langMatch?.[1] ?? "text"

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
      const onClick = () => {
        const text = code?.textContent ?? ""
        const write = navigator.clipboard?.writeText
        if (typeof write !== "function") return
        write
          .call(navigator.clipboard, text)
          .then(() => {
            setCopiedIndex(index)
          })
          .catch(() => {})
      }
      copyBtn.addEventListener("click", onClick)
      header.appendChild(copyBtn)

      pre.parentElement?.insertBefore(header, pre)
      created.push({ header, pre, btn: copyBtn, onClick })
    })

    return () => {
      for (const { header, pre, btn, onClick } of created) {
        btn.removeEventListener("click", onClick)
        header.remove()
        delete pre.dataset.enhanced
      }
    }
  }, [children])

  // Flip the copy label to "copied!" for 1.5s, then restore and clear state.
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
      setCopiedIndex(null)
    }, 1500)
    return () => {
      clearTimeout(t)
      btn.textContent = "[copy]"
    }
  }, [copiedIndex])

  return <div ref={rootRef}>{children}</div>
}
