import { CodeBlocks } from "./code-blocks"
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
 *
 * The prose token map (visible `## ` markers, `▎` blockquotes, `- ` lists,
 * accent inline code, `────` hr, `pre` header rows) lives in globals.css via
 * `.blog-prose`; CodeBlocks (client) adds the `lang · [copy]` header rows.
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
          <span className="flex flex-wrap gap-x-2">
            {post.tags.map((tag) => (
              <span key={tag} className="text-muted-foreground">
                [{tag}]
              </span>
            ))}
          </span>
        </div>
      </header>

      <CodeBlocks>
        <div className="blog-prose" dangerouslySetInnerHTML={{ __html: post.html }} />
      </CodeBlocks>
    </article>
  )
}