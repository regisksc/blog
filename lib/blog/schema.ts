import { z } from "zod"

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/

const coverImageSchema = z
  .object({
    src: z.string().min(1),
    alt: z.string().min(1, "cover image requires non-empty, meaningful alt"),
    caption: z.string().optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
  })
  .optional()

/**
 * Author-facing frontmatter schema. Validated at build time by the `validate`
 * job and again during `next build`. Rejects malformed posts early.
 *
 * `updatedAt` / `slug` are required; `title` is required and bounded;
 * tags bounded 1..8. Published/scheduled statuses demand their date field.
 */
export const postFrontmatterSchema = z
  .object({
    slug: z.string().regex(SLUG_RE, "slug must be kebab-case (a-z0-9 + hyphen)"),
    title: z.string().min(1).max(80, "title <= 80 chars"),
    subtitle: z.string().optional(),
    excerpt: z.string().optional(),
    status: z.enum(["draft", "scheduled", "published", "archived"]).default("draft"),
    publishedAt: z
      .string()
      .regex(ISO_RE, "publishedAt must be ISO 8601")
      .optional(),
    scheduledFor: z
      .string()
      .regex(ISO_RE, "scheduledFor must be ISO 8601")
      .optional(),
    updatedAt: z.string().regex(ISO_RE, "updatedAt must be ISO 8601"),
    tags: z.array(z.string().min(1)).min(1, "at least 1 tag").max(8, "at most 8 tags"),
    series: z
      .object({
        name: z.string().min(1),
        order: z.number().int().positive(),
      })
      .strict()
      .optional(),
    coverImage: coverImageSchema.optional(),
    canonicalUrl: z.string().url().optional(),
    featured: z.boolean().optional(),
    authors: z.array(z.string().min(1)).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    // Normalize tags to kebab-case + unique before this runs — handled in load.
    if (data.status === "published" && !data.publishedAt) {
      ctx.addIssue({
        code: "custom",
        path: ["publishedAt"],
        message: "publishedAt is required when status === 'published'",
      })
    }
    if (data.status === "scheduled" && !data.scheduledFor) {
      ctx.addIssue({
        code: "custom",
        path: ["scheduledFor"],
        message: "scheduledFor is required when status === 'scheduled'",
      })
    }
  })

export type PostFrontmatter = z.infer<typeof postFrontmatterSchema>