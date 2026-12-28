import type { Metadata } from "next"
import { Portfolio } from "@/components/terminal/portfolio"
import { FragmentExplosionProvider } from "@/lib/providers/fragment-explosion"
import { loadPublishedPosts } from "@/lib/blog/load"
import { buildAlternates } from "@/lib/site"

export const metadata: Metadata = {
  alternates: buildAlternates({ canonical: "/" }),
}

export default async function Page() {
  const blogPosts = await loadPublishedPosts()
  return (
    <FragmentExplosionProvider>
      <Portfolio blogPosts={blogPosts} />
    </FragmentExplosionProvider>
  )
}
