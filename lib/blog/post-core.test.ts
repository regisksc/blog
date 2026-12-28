import fs from "fs"
import os from "os"
import path from "path"
import { afterEach, describe, expect, it } from "vitest"
import {
  SUPPORTED_POST_EXTENSIONS,
  deriveExcerpt,
  effectiveStatus,
  loadRawPosts,
  loadRawPublishedPosts,
  normalizeDates,
  toKebab,
} from "./post-core.mjs"

const tempDirs: string[] = []

function makeTempPostsDir(files: Record<string, string>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "blog-post-core-"))
  tempDirs.push(dir)
  for (const [name, content] of Object.entries(files)) {
    fs.writeFileSync(path.join(dir, name), content, "utf8")
  }
  return dir
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe("post-core", () => {
  it("declares markdown and mdx as supported post extensions", () => {
    expect(SUPPORTED_POST_EXTENSIONS).toEqual([".md", ".mdx"])
  })

  it("normalizes YAML Date instances, kebab tags, and excerpts", () => {
    expect(
      normalizeDates({
        publishedAt: new Date("2026-01-15T09:00:00.000Z"),
        updatedAt: "2026-01-16T09:00:00Z",
      })
    ).toEqual({
      publishedAt: "2026-01-15T09:00:00Z",
      updatedAt: "2026-01-16T09:00:00Z",
    })
    expect(toKebab("  Offline First / Sync! ")).toBe("offline-first-sync")
    expect(deriveExcerpt("```ts\nconst x = 1\n```\n\nFirst paragraph here.")).toBe(
      "First paragraph here."
    )
  })

  it("promotes scheduled posts only after scheduledFor passes", () => {
    const now = new Date("2026-06-01T12:00:00Z")
    expect(
      effectiveStatus({ status: "scheduled", scheduledFor: "2026-06-01T11:59:59Z" }, now)
    ).toBe("published")
    expect(
      effectiveStatus({ status: "scheduled", scheduledFor: "2026-06-01T12:00:01Z" }, now)
    ).toBe("scheduled")
    expect(effectiveStatus({ status: "draft" }, now)).toBe("draft")
  })

  it("discovers .md and .mdx files, excludes drafts and future-scheduled posts, and sorts featured then newest", () => {
    const dir = makeTempPostsDir({
      "_draft.md": `---
slug: draft-post
title: Draft Post
status: draft
updatedAt: 2026-01-20T09:00:00Z
tags: [draft]
---

Draft body.
`,
      "future.md": `---
slug: future-post
title: Future Post
status: scheduled
scheduledFor: 2026-07-01T09:00:00Z
updatedAt: 2026-01-20T09:00:00Z
tags: [future]
---

Future body.
`,
      "due.mdx": `---
slug: due-mdx
title: Due MDX Post
status: scheduled
scheduledFor: 2026-05-01T09:00:00Z
updatedAt: 2026-05-01T09:00:00Z
tags: [mdx]
---

Due body.
`,
      "older-featured.md": `---
slug: older-featured
title: Older Featured
status: published
publishedAt: 2026-01-01T09:00:00Z
updatedAt: 2026-01-01T09:00:00Z
tags: [meta]
featured: true
---

Featured body.
`,
      ".hidden.md": `---
slug: hidden-post
title: Hidden Post
status: published
publishedAt: 2026-01-01T09:00:00Z
updatedAt: 2026-01-01T09:00:00Z
tags: [meta]
---

Hidden body.
`,
    })

    const now = new Date("2026-06-01T12:00:00Z")
    expect(loadRawPosts({ contentDir: dir, now }).map((p) => p.slug).sort()).toEqual([
      "draft-post",
      "due-mdx",
      "future-post",
      "older-featured",
    ])
    expect(loadRawPublishedPosts({ contentDir: dir, now }).map((p) => p.slug)).toEqual([
      "older-featured",
      "due-mdx",
    ])
  })

  it("throws when two post files declare the same slug", () => {
    const dir = makeTempPostsDir({
      "first.md": `---
slug: dup-slug
title: First Post
status: published
publishedAt: 2026-01-01T09:00:00Z
updatedAt: 2026-01-01T09:00:00Z
tags: [meta]
---

First body.
`,
      "second.md": `---
slug: dup-slug
title: Second Post
status: draft
updatedAt: 2026-01-02T09:00:00Z
tags: [meta]
---

Second body.
`,
    })

    expect(() => loadRawPosts({ contentDir: dir })).toThrow(/Duplicate post slug "dup-slug"/)
  })
})
