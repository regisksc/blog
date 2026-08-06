---
slug: hello-blog
title: Hello, Terminal
subtitle: Why this portfolio is now a blog
excerpt: A short note on adding a changelog-style blog to the terminal without breaking the aesthetic.
status: published
publishedAt: 2026-01-15T09:00:00Z
updatedAt: 2026-01-15T09:00:00Z
tags: [meta, design]
featured: true
---

The terminal isn't just where I run commands — it's where I think. So the blog
lives there too, rendered through the same lens.

## Why now

For years this site was a static portfolio: `about`, `experience`, `contact`,
`lab`. The REPL metaphor kept every change feel consistent, but it never had a
home for writing that is longer than a caption.

A changelog-style index — date, title, tags, reading time — fits the identity
without copying the `experience` card list.

## How posts render

Each post is a Markdown file with YAML front matter, validated at build time.
Code highlighting comes from shiki, scoped to the site tokens:

```ts
export const WORDS_PER_MINUTE = 200
export function estimateReadingMinutes(body: string): number {
  const words = body.trim().split(/\s+/).filter(Boolean).length
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE))
}
```

## What's next

Phase 1–3 focuses on the foundation, the index, and the reader. That's built
now.