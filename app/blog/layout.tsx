import type { Metadata, Viewport } from "next"
import { BlogShell } from "@/components/blog/blog-shell"
import { loadPublishedSummaries } from "@/lib/blog/load"

export const metadata: Metadata = {
  title: "Blog — Regis Kian",
  description:
    "A changelog of what I'm learning: mobile engineering, offline-first architecture, and the occasional meta note.",
}

export const viewport: Viewport = {
  themeColor: "#0f1210",
}

/**
 * Blog surface layout. The root layout pins `body { overflow: hidden }` for
 * the portfolio REPL, so this layout owns scrolling via the BlogShell frame.
 * Only PublishedSummary[] crosses into the client shell — post bodies stay in
 * their own route payloads.
 */
export default async function BlogLayout({ children }: { children: React.ReactNode }) {
  const posts = await loadPublishedSummaries()
  return (
    <BlogShell posts={posts}>
      {children}
    </BlogShell>
  )
}
