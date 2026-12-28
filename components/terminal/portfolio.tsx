"use client"

import { useState, useCallback, useEffect, useRef, type ReactNode } from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { TerminalInput, type TerminalInputHandle } from "./terminal-input"
import { SECTION_COMPONENTS } from "../sections/section-map"
import { RunCommandProvider } from "@/lib/providers/run-command"
import { MatrixRain } from "../effects/matrix-rain"
import { AsciiBackground } from "../effects/ascii-background"
import { DvdOverlay } from "../effects/dvd-overlay"
import { ScrollbackLog, type LogEntry } from "./scrollback-log"
import type { Theme, Section } from "@/lib/types"
import { THEMES } from "@/lib/types"
import { applySiteTheme, readStoredTheme } from "@/lib/theme"
import { sectionAliases, type CommandResult } from "@/lib/commands/catalog"
import { getStaticResponse } from "@/lib/commands/resolver"
import { useFragmentExplosion } from "@/hooks/use-fragment-explosion"
import { useEasterEggs } from "@/hooks/use-easter-eggs"
import { useReducedMotion } from "@/hooks/use-reduced-motion"
import type { PublishedSummary } from "@/lib/blog/types"

const BLOG_FADE_MS = 240

export function Portfolio({ blogPosts: _blogPosts = [] }: { blogPosts?: PublishedSummary[] }) {
  const router = useRouter()
  const reducedMotion = useReducedMotion()
  const [theme, setTheme] = useState<Theme>("green")
  const [isDark, setIsDark] = useState(true)
  const [themeHydrated, setThemeHydrated] = useState(false)
  const [isLeavingToBlog, setIsLeavingToBlog] = useState(false)
  const navTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const leavingRef = useRef(false)
  const [log, setLog] = useState<LogEntry[]>([])
  const logIdRef = useRef(0)
  const contentRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<TerminalInputHandle>(null)
  const { isLocked: isFragmentingLocked, trigger: triggerFragmentExplosion } = useFragmentExplosion(contentRef)
  const {
    matrixPhase,
    glitchPhase,
    upsideDownPhase,
    dvdPhase,
    triggerMatrix,
    triggerGlitch,
    triggerUpsideDown,
    triggerDvd,
    startCycle,
    stopCycle,
  } = useEasterEggs(setTheme)

  // Effects fade out smoothly via opacity. Class-toggling effects keep their
  // classes through active + exiting; the wrapper handles the fade.
  const fadeStyle = (phase: "hidden" | "active" | "exiting"): React.CSSProperties => ({
    opacity: phase === "exiting" ? 0 : 1,
    transition: "opacity 320ms ease-out",
  })

  // Hydrate persisted theme/mode after mount so SSR and initial client render match.
  useEffect(() => {
    const stored = readStoredTheme()
    setTheme(stored.theme)
    setIsDark(stored.isDark)
    setThemeHydrated(true)
  }, [])

  // Apply and persist theme + light/dark on <html> once hydrated.
  useEffect(() => {
    if (!themeHydrated) return
    applySiteTheme(theme, isDark)
  }, [theme, isDark, themeHydrated])

  // Clean up pending blog transition timer on unmount.
  useEffect(() => {
    return () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current)
    }
  }, [])

  const navigateToBlog = useCallback(() => {
    if (leavingRef.current) return
    leavingRef.current = true
    setIsLeavingToBlog(true)
    if (reducedMotion) {
      router.push("/blog/")
      return
    }
    navTimerRef.current = setTimeout(() => {
      router.push("/blog/")
    }, BLOG_FADE_MS)
  }, [reducedMotion, router])

  // Render a section as an inline output node for the history stream.
  const renderSection = useCallback((section: Exclude<Section, "blog">): ReactNode => {
    const Component = SECTION_COMPONENTS[section]
    return <Component />
  }, [])

  const handleCommand = useCallback((command: string): CommandResult => {
    if (isFragmentingLocked && command !== "shatter") {
      return { success: false, message: "fragment protocol running..." }
    }

    // Section navigation → `blog` transitions cleanly into /blog/; others print inline.
    if (sectionAliases[command]) {
      const section = sectionAliases[command]
      if (section === "blog") {
        navigateToBlog()
        return { success: true, message: "opening ~/blog..." }
      }
      return { success: true, node: renderSection(section) }
    }

    // Theme / mode.
    if (command === "light" || command === "day") {
      setIsDark(false)
      return { success: true, message: "let there be light" }
    }
    if (command === "dark" || command === "night") {
      setIsDark(true)
      return { success: true, message: "darkness falls" }
    }
    if (command === "stop") {
      stopCycle()
      return { success: true, message: "stopped" }
    }
    if (command.startsWith("theme ")) {
      const arg = command.split(" ")[1]
      // `theme cycle` / `theme stop` are variants of the theme command.
      if (arg === "cycle") {
        stopCycle()
        startCycle()
        return { success: true, message: "cycling themes... type 'theme stop' to end" }
      }
      if (arg === "stop") {
        stopCycle()
        return { success: true, message: "stopped" }
      }
      const themeName = arg as Theme
      if ((THEMES as readonly string[]).includes(themeName)) {
        stopCycle()
        setTheme(themeName)
        return { success: true, message: `theme set to ${themeName}` }
      }
      return { success: false, message: "themes: green, amber, rose, cyan, violet, cycle" }
    }

    // Pure-response commands.
    const staticResult = getStaticResponse(command)
    if (staticResult) return staticResult

    // Stateful / effect commands.
    switch (command) {
      case "clear":
      case "cls":
      case "reset":
        setLog([])
        return { success: true }

      case "shatter":
        if (triggerFragmentExplosion()) {
          return { success: true, message: "fragment protocol activated..." }
        }
        return { success: true, message: "fragment protocol already running" }

      case "sudo":
      case "sudo rm -rf":
      case "sudo rm -rf /":
      case "rm -rf /":
        triggerGlitch()
        return { success: true, message: "permission denied... just kidding, nice try" }

      case "matrix":
        triggerMatrix()
        return { success: true, message: "wake up, neo..." }

      case "glitch":
      case "crash":
        triggerGlitch()
        return { success: true, message: "system malfunction..." }

      case "dvd":
        triggerDvd()
        return { success: true, message: "you know what to do" }

      case "upside-down":
      case "upside down":
      case "hawkins":
        triggerUpsideDown()
        return { success: true, message: "you've entered the upside-down" }

      case "reboot":
      case "restart":
        window.location.reload()
        return { success: true, message: "rebooting..." }

      case "hire me":
        triggerDvd()
        return { success: true, node: renderSection("contact") }

      default:
        return { success: false, message: `zsh: command not found: ${command}` }
    }
  }, [isFragmentingLocked, navigateToBlog, renderSection, triggerGlitch, triggerMatrix, triggerUpsideDown, triggerDvd, startCycle, stopCycle, triggerFragmentExplosion])

  // Every executed command appends an entry (text or rendered node) to the stream.
  const runCommand = useCallback((command: string, opts?: { hideCommand?: boolean }): { success: boolean; message?: string } => {
    const isClear = ["clear", "cls", "reset"].includes(command)
    if (isClear) {
      // Wipe the stream, then re-run `about` so the user isn't left with a blank prompt.
      setLog([])
      const aboutResult = handleCommand("about")
      setLog([{
        id: logIdRef.current++,
        command: "about",
        message: aboutResult.message,
        node: aboutResult.node,
        success: aboutResult.success,
        hideCommand: true,
      }])
      return { success: true }
    }

    const result = handleCommand(command)
    setLog(prev => [
      ...prev,
      {
        id: logIdRef.current++,
        command,
        message: result.message,
        node: result.node,
        success: result.success,
        hideCommand: opts?.hideCommand,
      },
    ])
    return { success: result.success, message: result.message }
  }, [handleCommand])

  // On first load, auto-type `about` and submit it, like a fresh shell greeting.
  const bootedRef = useRef(false)
  useEffect(() => {
    if (bootedRef.current) return
    bootedRef.current = true
    const t = setTimeout(() => {
      // Boot command is hidden so the scrollback starts at the top of About
      // instead of pinning to the bottom.
      inputRef.current?.autoType("about", { hideCommand: true })
    }, 500)
    return () => clearTimeout(t)
  }, [])

  // Sections can run commands via the RunCommandProvider context — no window
// event bus needed.

  return (
    <div
      data-portfolio-root
      data-leaving={isLeavingToBlog ? "true" : undefined}
      className={`
        relative h-screen w-screen flex flex-col overflow-hidden
        transition-opacity duration-250 ease-out motion-reduce:transition-none
        ${isLeavingToBlog ? "opacity-0" : "opacity-100"}
      `}
    >
      {/* Opaque base fill + animated ASCII field */}
      <div className="fixed inset-0 -z-20 bg-background" aria-hidden="true" />
      <AsciiBackground />

      {matrixPhase !== "hidden" && <MatrixRain />}
      {dvdPhase !== "hidden" && (
        <div style={fadeStyle(dvdPhase)}>
          <DvdOverlay />
        </div>
      )}

      {/* REPL history stream — grows and scrolls above the prompt. Each
          class-toggling effect gets its own opacity wrapper, so one effect
          fading out doesn't interrupt another effect that is still active. */}
      <RunCommandProvider run={runCommand}>
        <div
          ref={contentRef}
          className="flex-1 min-h-0 flex flex-col"
          style={fadeStyle(glitchPhase)}
          data-glitch-target
        >
          <div
            className={`flex-1 min-h-0 flex flex-col ${glitchPhase !== "hidden" ? "animate-glitch" : ""}`}
            style={fadeStyle(upsideDownPhase)}
          >
            <div className={`flex-1 min-h-0 flex flex-col ${upsideDownPhase !== "hidden" ? "upside-down" : ""}`}>
              <ScrollbackLog entries={log} />
            </div>
          </div>
        </div>
      </RunCommandProvider>

      {/* Bottom prompt bar */}
      <div className="flex-shrink-0">
        <TerminalInput ref={inputRef} onCommand={runCommand} disabled={isFragmentingLocked} />

        <footer className="border-t border-border">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-xs text-muted-foreground font-mono">
              <span>
                <span className="text-primary">$</span> built with next.js
              </span>
              <Link
                href="/blog/"
                onClick={(event) => {
                  if (
                    event.button !== 0 ||
                    event.metaKey ||
                    event.ctrlKey ||
                    event.shiftKey ||
                    event.altKey
                  ) {
                    return
                  }
                  event.preventDefault()
                  navigateToBlog()
                }}
                className="text-foreground underline decoration-dotted underline-offset-2 transition-colors hover:text-primary focus-visible:outline focus-visible:outline-1 focus-visible:outline-primary"
              >
                ~/blog ↗
              </Link>
            </div>
            <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono">
              <span className="hidden sm:inline opacity-60">run &quot;help&quot; to list commands</span>
              <div className="flex items-center gap-1.5">
                <div className="w-1.5 h-1.5 rounded-full bg-primary animate-subtle-pulse" />
                <span>available for work</span>
              </div>
            </div>
          </div>
        </footer>
      </div>
    </div>
  )
}
