import { Portfolio } from "@/components/terminal/portfolio"
import { FragmentExplosionProvider } from "@/lib/providers/fragment-explosion"
import { loadPublishedSummaries } from "@/lib/blog/load"

export default async function Page() {
  const blogPosts = await loadPublishedSummaries()
  return (
    <FragmentExplosionProvider>
      <Portfolio blogPosts={blogPosts} />
    </FragmentExplosionProvider>
  )
}