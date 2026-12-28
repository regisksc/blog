import type { Metadata } from "next"
import { PostIndex } from "@/components/blog/post-index"
import {
  BLOG_DESCRIPTION,
  BLOG_TITLE,
  DEFAULT_OG_IMAGE_PATH,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  SITE_NAME,
  buildAlternates,
} from "@/lib/site"

export const metadata: Metadata = {
  title: BLOG_TITLE,
  description: BLOG_DESCRIPTION,
  alternates: buildAlternates({ canonical: "/blog" }),
  openGraph: {
    type: "website",
    url: "/blog",
    siteName: SITE_NAME,
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    images: [
      {
        url: DEFAULT_OG_IMAGE_PATH,
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
        alt: BLOG_TITLE,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: BLOG_TITLE,
    description: BLOG_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE_PATH],
  },
}

export default async function BlogIndexPage() {
  return (
    <main className="flex flex-col gap-6">
      <header className="border-b border-border pb-4">
        <h1 className="font-mono text-sm text-muted-foreground">~/blog</h1>
        <p className="mt-1 font-mono text-xs text-muted-foreground">
          changelog of things i&apos;ve learned — click a row to read it, ? for man
        </p>
      </header>
      <PostIndex />
    </main>
  )
}
