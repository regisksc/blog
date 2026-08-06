import type { Metadata } from "next"
import { PostIndex } from "@/components/blog/post-index"
import { loadPublishedPosts } from "@/lib/blog/load"

export const metadata: Metadata = {
  title: "Blog — Regis Kian",
  description:
    "A changelog of what I'm learning: mobile engineering, offline-first architecture, and the occasional meta note.",
}

export default async function BlogIndexPage() {
  const posts = await loadPublishedPosts()
  return (
    <main className="flex flex-col gap-6">
      <header className="border-b border-border pb-4">
        <h1 className="font-mono text-sm text-muted-foreground">~/blog</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          changelog of things i&apos;ve learned — click a row to read it
        </p>
      </header>
      <PostIndex posts={posts} />
    </main>
  )
}
