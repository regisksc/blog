import type { BlogPost } from "@/lib/blog/types"

function formatDate(iso?: string): string {
  if (!iso) return ""
  return new Date(iso).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  })
}

/**
 * The shared post body: header metadata + rendered prose. Used by both the
 * `/blog/[slug]` full route and the PostWindow modal so one source of truth
 * drives the visual render (the human approval gate per the plan).
 */
export function PostReader({ post }: { post: BlogPost }) {
  return (
    <article className="w-full max-w-prose">
      <header className="mb-8 border-b border-border pb-6">
        {post.featured && (
          <p className="mb-2 font-mono text-xs text-primary">★ featured</p>
        )}
        <h1 className="text-2xl font-bold leading-tight sm:text-3xl">{post.title}</h1>
        {post.subtitle && (
          <p className="mt-2 text-base text-muted-foreground">{post.subtitle}</p>
        )}
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 font-mono text-xs text-muted-foreground">
          <span>{post.authors.join(", ")}</span>
          <span>{formatDate(post.publishedAt ?? post.updatedAt)}</span>
          <span>{post.readingTime} min read</span>
          <span className="flex flex-wrap gap-1.5">
            {post.tags.map((tag) => (
              <span key={tag} className="rounded-full border border-border bg-secondary px-2 py-0.5 text-[11px] text-secondary-foreground">
                #{tag}
              </span>
            ))}
          </span>
        </div>
      </header>

      <div className="blog-prose" dangerouslySetInnerHTML={{ __html: post.html }} />
    </article>
  )
}