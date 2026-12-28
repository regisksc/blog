import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { mdxComponents } from "@/components/blog/mdx/registry"
import { PostReader } from "@/components/blog/post-reader"
import { PostWindow } from "@/components/blog/post-window"
import {
  isListed,
  loadPost,
  loadPostContent,
  loadPublishedSummaries,
  toPostSummary,
} from "@/lib/blog/load"
import type { PublishedSummary } from "@/lib/blog/types"

interface PageProps {
  params: Promise<{ slug: string }>
}

export async function generateStaticParams() {
  const posts = await loadPublishedSummaries()
  return posts.map((post) => ({ slug: post.slug }))
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params
  const post = await loadPost(slug)
  if (!post || !isListed(post)) return {}
  return {
    title: `${post.title} — Regis Kian`,
    description: post.excerpt,
  }
}

/**
 * Route-as-modal post view. Renders directly inside BlogShell's sibling modal
 * slot so the full modal content ships in the server HTML.
 */
export default async function BlogPostModalPage({ params }: PageProps) {
  const { slug } = await params
  const loaded = await loadPostContent(slug)
  if (!loaded || !isListed(loaded.post)) notFound()

  const { post, Content } = loaded
  const summary = toPostSummary(post) as PublishedSummary
  const published = await loadPublishedSummaries()
  const idx = published.findIndex((p) => p.slug === slug)
  const prev = idx > 0 ? published[idx - 1] : null
  const next = idx >= 0 && idx < published.length - 1 ? published[idx + 1] : null

  return (
    <PostWindow summary={summary} prev={prev} next={next} source={post.body}>
      <PostReader post={summary}>
        <Content components={mdxComponents} />
      </PostReader>
    </PostWindow>
  )
}
