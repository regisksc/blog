#!/usr/bin/env node
/**
 * Scaffolds a new blog post from content/.template.md.
 *
 * Usage:
 *   node scripts/new-post.mjs <slug> ["Human Readable Title"]
 *
 * Creates content/posts/<slug>.md with today's updatedAt and a slugified
 * title. Never touches git — authoring is a plain file write (the GitHub
 * Actions post.yml workflow wraps this in a PR).
 */
import fs from "node:fs"
import path from "node:path"
import { fileURLToPath } from "node:url"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(__dirname, "..")
const templatePath = path.join(repoRoot, "content/.template.md")
const postsDir = path.join(repoRoot, "content/posts")

const slugArg = process.argv[2]
if (!slugArg) {
  console.error("usage: node scripts/new-post.mjs <slug> [\"Title\"]")
  process.exit(1)
}

const slug = slugArg.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "")
if (!slug) {
  console.error("error: invalid slug")
  process.exit(1)
}

const title =
  process.argv[3] ??
  slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ")

if (!fs.existsSync(templatePath)) {
  console.error(`error: template not found at ${templatePath}`)
  process.exit(1)
}

fs.mkdirSync(postsDir, { recursive: true })

const now = new Date().toISOString().replace(/\.\d{3}Z$/, "Z")
let template = fs.readFileSync(templatePath, "utf8")
template = template
  .replace("slug: my-first-post", `slug: ${slug}`)
  .replace("title: My First Post", `title: ${title}`)
  .replace("updatedAt: 2026-01-01T09:00:00Z", `updatedAt: ${now}`)

const target = path.join(postsDir, `${slug}.md`)
if (fs.existsSync(target)) {
  console.error(`error: ${target} already exists`)
  process.exit(1)
}

fs.writeFileSync(target, template, "utf8")
console.log(`created ${path.relative(repoRoot, target)}`)