"use client"

import { useEffect, useRef, useState } from "react"
import { useBlogShell } from "./blog-shell-context"

/**
 * Interactive vim-style `:` command bar pinned to the bottom of the blog
 * surface (sits above the modal scrim when open in modal mode).
 */
export function BlogCommandBar() {
  const { commandBarOpen, closeCommandBar, runBlogCommand, commandFeedback } =
    useBlogShell()
  const [value, setValue] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!commandBarOpen) {
      setValue("")
      return
    }
    const raf = requestAnimationFrame(() => {
      inputRef.current?.focus()
    })
    return () => cancelAnimationFrame(raf)
  }, [commandBarOpen])

  if (!commandBarOpen) return null

  return (
    <form
      role="search"
      aria-label="Blog command bar"
      data-blog-command-bar
      className="fixed inset-x-0 bottom-0 z-[10150] flex items-center gap-2 border-t border-primary/50 bg-card px-4 py-2 font-mono text-sm text-foreground shadow-2xl"
      onSubmit={(event) => {
        event.preventDefault()
        const raw = value
        setValue("")
        runBlogCommand(raw)
      }}
    >
      <span className="shrink-0 font-bold text-primary" aria-hidden="true">
        :
      </span>
      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault()
            event.stopPropagation()
            closeCommandBar()
          }
        }}
        aria-label="Blog command"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="zoom + | - | 0 | 120 · theme <name> · light/dark · open <slug> · home · q"
        className="min-w-0 flex-1 bg-transparent text-foreground outline-none placeholder:text-muted-foreground/70"
      />
      {commandFeedback ? (
        <span
          className={`hidden shrink-0 text-xs sm:inline ${
            commandFeedback.isError ? "text-destructive" : "text-primary"
          }`}
        >
          {commandFeedback.text}
        </span>
      ) : (
        <span className="hidden shrink-0 text-xs text-muted-foreground sm:inline">
          enter run · esc close
        </span>
      )}
    </form>
  )
}
