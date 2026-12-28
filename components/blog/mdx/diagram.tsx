"use client"

import { useEffect, useId, useRef, useState } from "react"

export interface DiagramProps {
  chart: string
}

/**
 * Client-rendered Mermaid diagram. Lazily imports mermaid on mount, reads
 * site CSS tokens from :root, and falls back to the raw <pre> source when
 * unhydrated, without JS, or on render error.
 */
export function Diagram({ chart }: DiagramProps) {
  const rawId = useId()
  const baseId = `mermaid-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`
  const attemptRef = useRef(0)
  const [svg, setSvg] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    setSvg(null)
    setError(null)

    async function renderDiagram() {
      try {
        const mermaidModule = await import("mermaid")
        const mermaid = mermaidModule.default
        const styles = getComputedStyle(document.documentElement)
        const token = (name: string, fallback: string) =>
          styles.getPropertyValue(name).trim() || fallback

        const background = token("--background", "#09090b")
        const foreground = token("--foreground", "#e4e4e7")
        const card = token("--card", "#18181b")
        const muted = token("--muted", "#27272a")
        const mutedForeground = token("--muted-foreground", "#a1a1aa")
        const primary = token("--primary", "#00aa00")
        const border = token("--border", "#3f3f46")
        const fontMono = token("--font-mono", "'JetBrains Mono', monospace")

        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: "base",
          themeVariables: {
            fontFamily: fontMono,
            background,
            primaryColor: card,
            primaryTextColor: foreground,
            primaryBorderColor: primary,
            lineColor: mutedForeground,
            secondaryColor: muted,
            secondaryTextColor: foreground,
            secondaryBorderColor: border,
            tertiaryColor: background,
            tertiaryTextColor: foreground,
            tertiaryBorderColor: border,
            textColor: foreground,
            nodeBorder: primary,
            clusterBkg: card,
            clusterBorder: border,
            edgeLabelBackground: card,
          },
        })

        const renderId = `${baseId}-${++attemptRef.current}`
        const result = await mermaid.render(renderId, chart)
        if (!cancelled) {
          setSvg(result.svg)
        }
      } catch {
        if (!cancelled) {
          setError("Diagram could not be rendered.")
        }
      }
    }

    void renderDiagram()
    return () => {
      cancelled = true
    }
  }, [chart, baseId])

  return (
    <figure className="blog-diagram" aria-label="diagram">
      <figcaption className="blog-diagram-header">diagram</figcaption>
      {svg ? (
        <div
          className="blog-diagram-svg"
          role="img"
          aria-label="diagram"
          dangerouslySetInnerHTML={{ __html: svg }}
        />
      ) : (
        <pre
          className="blog-diagram-source"
          data-enhanced="true"
          aria-label="diagram"
        >
          <code>{chart}</code>
        </pre>
      )}
      {error ? (
        <p className="blog-diagram-error" role="alert">
          {error}
        </p>
      ) : null}
    </figure>
  )
}
