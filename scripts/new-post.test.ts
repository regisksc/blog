import { describe, expect, it } from "vitest"
import matter from "gray-matter"
import { renderPostTemplate } from "./new-post.mjs"

const TEMPLATE = `---
slug: my-first-post
title: My First Post
subtitle: A short kicker
excerpt: One or two sentences.
status: draft
updatedAt: 2026-01-01T09:00:00Z
tags: [tag-one, tag-two]
featured: false
---

Body.
`

describe("renderPostTemplate", () => {
  it("escapes regex replacement tokens like $&, $', and $$ literally", () => {
    const rawTitle = "Cost $$50 & $& or $' today"
    const rendered = renderPostTemplate(TEMPLATE, {
      slug: "regex-tokens",
      title: rawTitle,
      now: "2026-12-28T22:00:00Z",
    })
    const { data } = matter(rendered)
    expect(data.slug).toBe("regex-tokens")
    expect(data.title).toBe(rawTitle)
    expect(new Date(data.updatedAt).toISOString()).toBe("2026-12-28T22:00:00.000Z")
  })

  it("double-quotes colons, quotes, and strips newlines so YAML frontmatter stays valid", () => {
    const rendered = renderPostTemplate(TEMPLATE, {
      slug: "yaml-specials",
      title: 'Part 1: "Offline"\nLine two\r\nLine three # note',
      now: "2026-12-28T22:00:00Z",
    })
    expect(rendered).toContain('title: "Part 1: \\"Offline\\" Line two Line three # note"')
    const { data } = matter(rendered)
    expect(data.title).toBe('Part 1: "Offline" Line two Line three # note')
  })

  it("throws when any required template placeholder is missing", () => {
    expect(() =>
      renderPostTemplate(TEMPLATE.replace("title: My First Post", "title: Changed"), {
        slug: "missing-title",
        title: "Hello",
        now: "2026-12-28T22:00:00Z",
      })
    ).toThrow(/title: My First Post/)
    expect(() =>
      renderPostTemplate(TEMPLATE.replace("slug: my-first-post", "slug: other"), {
        slug: "missing-slug",
        title: "Hello",
        now: "2026-12-28T22:00:00Z",
      })
    ).toThrow(/slug: my-first-post/)
    expect(() =>
      renderPostTemplate(TEMPLATE.replace("updatedAt: 2026-01-01T09:00:00Z", "updatedAt: 2025-01-01T00:00:00Z"), {
        slug: "missing-date",
        title: "Hello",
        now: "2026-12-28T22:00:00Z",
      })
    ).toThrow(/updatedAt: 2026-01-01T09:00:00Z/)
  })
})
