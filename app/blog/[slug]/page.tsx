import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { PostReader } from "@/components/blog/post-reader"
import { loadPost, loadPublishedPosts } from "@/lib/blog/load"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  const posts = await loadPublishedPosts()
  return posts.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const post = await loadPost(slug)
  if (!post || post.status !== "published") return {}
  return {
    title: `${post.title} — Regis Kian`,
    description: post.excerpt,
  }
}

/**
 * Full-route reader. The modal is the primary surface; this page exists for
 * shareable URLs, SEO, and the modal's "open full page" link.
 */
export default async function BlogPostPage({ params }: PageProps) {
  const { slug } = await params
  const post = await loadPost(slug)
  if (!post || post.status !== "published") notFound()

  const published = await loadPublishedPosts()
  const idx = published.findIndex((p) => p.slug === slug)
  const prev = idx > 0 ? published[idx - 1] : null
  const next = idx >= 0 && idx < published.length - 1 ? published[idx + 1] : null

  return (
    <main className="flex flex-col gap-6">
      <div>
        <p className="font-mono text-xs">
          <Link href="/blog" className="text-muted-foreground underline underline-offset-2 hover:text-primary">
            ~/blog
          </Link>
          <span className="text-muted-foreground"> / {post.slug}.md</span>
        </p>
      </div>

      <PostReader post={post} />

      <nav
        aria-label="Post navigation"
        className="mt-10 grid gap-3 border-t border-border pt-6 font-mono text-xs sm:grid-cols-2"
      >
        {prev ? (
          <Link
            href={`/blog/${prev.slug}`}
            className="rounded-sm border border-border bg-card px-4 py-3 transition-colors hover:bg-muted"
          >
            <span className="block text-muted-foreground">← prev</span>
            <span className="mt-1 block truncate text-foreground">{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link
            href={`/blog/${next.slug}`}
            className="rounded-sm border border-border bg-card px-4 py-3 text-right transition-colors hover:bg-muted"
          >
            <span className="block text-muted-foreground">next →</span>
            <span className="mt-1 block truncate text-foreground">{next.title}</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
    </main>
  )
}