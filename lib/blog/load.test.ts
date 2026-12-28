import { afterEach, describe, expect, it, vi } from "vitest"
import { loadPostContent, loadPublishedPosts, loadPublishedSummaries } from "./load"

const SHIKI_TIMEOUT = 20_000

afterEach(() => {
  vi.unstubAllEnvs()
})

describe("blog loader", () => {
  it(
    "loadPublishedSummaries omits body and html fields",
    async () => {
      const summaries = await loadPublishedSummaries()
      expect(summaries.length).toBeGreaterThan(0)
      for (const summary of summaries) {
        expect(summary.status).toBe("published")
        expect("body" in summary).toBe(false)
        expect("html" in summary).toBe(false)
      }
    },
    SHIKI_TIMEOUT
  )

  it(
    "loadPostContent returns post body and Content component for an existing slug",
    async () => {
      const loaded = await loadPostContent("hello-blog")
      expect(loaded).not.toBeNull()
      expect(loaded?.post.slug).toBe("hello-blog")
      expect(loaded?.post.body.length).toBeGreaterThan(0)
      expect("html" in (loaded?.post ?? {})).toBe(false)
      expect(typeof loaded?.Content).toBe("function")
    },
    SHIKI_TIMEOUT
  )

  it(
    "includes drafts only when NODE_ENV is development and BLOG_SHOW_DRAFTS is 1",
    async () => {
      vi.stubEnv("NODE_ENV", "development")
      vi.stubEnv("BLOG_SHOW_DRAFTS", "1")
      const devPosts = await loadPublishedPosts()
      const devSummaries = await loadPublishedSummaries()
      expect(
        devPosts.some((p) => p.slug === "draft-post" && String(p.status) === "draft")
      ).toBe(true)
      expect(
        devSummaries.some((p) => p.slug === "draft-post" && String(p.status) === "draft")
      ).toBe(true)

      vi.stubEnv("BLOG_SHOW_DRAFTS", "")
      const devNoFlag = await loadPublishedSummaries()
      expect(devNoFlag.some((p) => String(p.status) === "draft")).toBe(false)

      vi.stubEnv("NODE_ENV", "production")
      vi.stubEnv("BLOG_SHOW_DRAFTS", "1")
      const prodPosts = await loadPublishedPosts()
      const prodSummaries = await loadPublishedSummaries()
      expect(prodPosts.some((p) => String(p.status) === "draft")).toBe(false)
      expect(prodSummaries.some((p) => String(p.status) === "draft")).toBe(false)
    },
    SHIKI_TIMEOUT
  )
})
