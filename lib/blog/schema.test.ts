import { describe, expect, it } from "vitest"
import { postFrontmatterSchema } from "./schema"

const valid = {
  slug: "hello-world",
  title: "Hello World",
  status: "published",
  publishedAt: "2026-01-15T09:00:00Z",
  updatedAt: "2026-01-15T09:00:00Z",
  tags: ["one", "two"],
}

describe("postFrontmatterSchema", () => {
  it("accepts a valid published post", () => {
    expect(postFrontmatterSchema.safeParse(valid).success).toBe(true)
  })

  it("rejects a non-kebab slug", () => {
    const r = postFrontmatterSchema.safeParse({ ...valid, slug: "Hello World" })
    expect(r.success).toBe(false)
  })

  it("requires publishedAt when status is published", () => {
    const noDate: Record<string, unknown> = { ...valid }
    delete noDate.publishedAt
    const r = postFrontmatterSchema.safeParse(noDate)
    expect(r.success).toBe(false)
  })

  it("accepts a draft without publishedAt", () => {
    const draft = { ...valid, status: "draft", publishedAt: undefined }
    delete draft.publishedAt
    expect(postFrontmatterSchema.safeParse(draft).success).toBe(true)
  })

  it("rejects > 8 tags", () => {
    const r = postFrontmatterSchema.safeParse({
      ...valid,
      tags: Array.from({ length: 9 }, (_, i) => `tag${i}`),
    })
    expect(r.success).toBe(false)
  })

  it("rejects non-ISO dates", () => {
    const r = postFrontmatterSchema.safeParse({ ...valid, updatedAt: "yesterday" })
    expect(r.success).toBe(false)
  })
})