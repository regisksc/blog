import fs from "fs"
import os from "os"
import path from "path"
import { afterEach, describe, expect, it } from "vitest"
import { buildOgMarkup, generateOgImages } from "./generate-og.mjs"

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47])
const tempDirs: string[] = []

function makeTempDir(prefix: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix))
  tempDirs.push(dir)
  return dir
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) {
    fs.rmSync(dir, { recursive: true, force: true })
  }
})

describe("generate-og", () => {
  it("builds flexbox markup containing title, host, and prompt metadata", () => {
    const node = buildOgMarkup({
      prompt: "regis@dev ~/blog $ cat hello-blog.md",
      eyebrow: "POST // 2026-01-15",
      title: "Hello, Terminal",
      subtitle: "Why this portfolio is now a blog",
      tags: ["meta", "design"],
      siteHost: "regis.isroot.in",
    })
    const serialized = JSON.stringify(node)
    expect(serialized).toContain("Hello, Terminal")
    expect(serialized).toContain("regis.isroot.in")
    expect(serialized).not.toContain('"display":"grid"')
  })

  it("emits valid PNGs for default and published posts without leaking drafts", async () => {
    const contentDir = makeTempDir("og-content-")
    const outDir = makeTempDir("og-out-")

    fs.writeFileSync(
      path.join(contentDir, "published.md"),
      `---
slug: sample-published
title: Sample Published Post
subtitle: Testing static OG output
status: published
publishedAt: 2026-01-15T09:00:00Z
updatedAt: 2026-01-15T09:00:00Z
tags: [mobile, seo]
---

Published body.
`,
      "utf8"
    )
    fs.writeFileSync(
      path.join(contentDir, "_draft-post.md"),
      `---
slug: draft-post
title: Secret Draft Post
status: draft
updatedAt: 2026-01-20T09:00:00Z
tags: [draft]
---

Should never emit an OG card.
`,
      "utf8"
    )
    fs.writeFileSync(
      path.join(contentDir, "scheduled-future.md"),
      `---
slug: future-post
title: Future Scheduled Post
status: scheduled
scheduledFor: 2027-01-01T00:00:00Z
updatedAt: 2026-01-20T09:00:00Z
tags: [future]
---

Should never emit an OG card before its publish date.
`,
      "utf8"
    )

    const emitted = await generateOgImages({
      contentDir,
      outDir,
      now: new Date("2026-06-01T00:00:00Z"),
    })

    expect(emitted.map((f: string) => path.basename(f)).sort()).toEqual([
      "default.png",
      "sample-published.png",
    ])

    for (const filename of ["default.png", "sample-published.png"]) {
      const buf = fs.readFileSync(path.join(outDir, filename))
      expect(buf.length).toBeGreaterThan(1024)
      expect(buf.subarray(0, 4).equals(PNG_MAGIC)).toBe(true)
    }

    expect(fs.existsSync(path.join(outDir, "draft-post.png"))).toBe(false)
    expect(fs.existsSync(path.join(outDir, "future-post.png"))).toBe(false)
  }, 30_000)
})
