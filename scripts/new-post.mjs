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

const REQUIRED_PLACEHOLDERS = [
  "slug: my-first-post",
  "title: My First Post",
  "updatedAt: 2026-01-01T09:00:00Z",
]

/**
 * @param {string} template
 * @param {{ slug: string, title: string, now: string }} fields
 * @returns {string}
 */
export function renderPostTemplate(template, { slug, title, now }) {
  const missing = REQUIRED_PLACEHOLDERS.filter((token) => !template.includes(token))
  if (missing.length > 0) {
    throw new Error(
      `template missing required placeholder(s): ${missing.join(", ")}`
    )
  }

  const yamlTitle = JSON.stringify(title.replace(/[\r\n]+/g, " ").trim())

  return template
    .replace("slug: my-first-post", () => `slug: ${slug}`)
    .replace("title: My First Post", () => `title: ${yamlTitle}`)
    .replace("updatedAt: 2026-01-01T09:00:00Z", () => `updatedAt: ${now}`)
}

/**
 * Write a newly generated post exclusively so concurrent runs or dangling
 * symlinks cannot truncate an existing file.
 * @param {string} target
 * @param {string} content
 */
export function writePostExclusive(target, content) {
  try {
    fs.writeFileSync(target, content, { encoding: "utf8", flag: "wx" })
  } catch (err) {
    if (err && typeof err === "object" && "code" in err && err.code === "EEXIST") {
      throw new Error(`${target} already exists`)
    }
    throw err
  }
}

function main() {
  const slugArg = process.argv[2]
  if (!slugArg) {
    console.error('usage: node scripts/new-post.mjs <slug> ["Title"]')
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
  let rendered
  try {
    const template = fs.readFileSync(templatePath, "utf8")
    rendered = renderPostTemplate(template, { slug, title, now })
  } catch (err) {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }

  const target = path.join(postsDir, `${slug}.md`)
  try {
    writePostExclusive(target, rendered)
  } catch (err) {
    console.error(`error: ${err instanceof Error ? err.message : String(err)}`)
    process.exit(1)
  }
  console.log(`created ${path.relative(repoRoot, target)}`)
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isCli) {
  main()
}
