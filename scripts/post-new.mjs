#!/usr/bin/env node
import fs from "node:fs"
import path from "node:path"

const SLUG_ARG_RE = /^_?[a-z0-9]+(?:-[a-z0-9]+)*$/

const rawArg = process.argv[2]
if (!rawArg || !SLUG_ARG_RE.test(rawArg)) {
  console.error(
    "Usage: node scripts/post-new.mjs <slug>\n" +
      "  <slug> must be kebab-case (a-z0-9 + hyphen), optionally prefixed with `_`\n" +
      "  for permanent draft/example files (e.g. `my-post` or `_example-post`)."
  )
  process.exit(1)
}

const isUnderscored = rawArg.startsWith("_")
const slug = isUnderscored ? rawArg.slice(1) : rawArg
const filename = `${rawArg}.mdx`
const rootDir = process.cwd()
const templatePath = path.join(rootDir, "content", ".template.mdx")
const postsDir = path.join(rootDir, "content", "posts")
const targetPath = path.join(postsDir, filename)

if (fs.existsSync(targetPath)) {
  console.error(`Error: content/posts/${filename} already exists.`)
  process.exit(1)
}

if (fs.existsSync(postsDir)) {
  for (const existing of fs.readdirSync(postsDir)) {
    if ((!existing.endsWith(".md") && !existing.endsWith(".mdx")) || existing.startsWith(".")) {
      continue
    }
    const existingBase = existing.replace(/\.(md|mdx)$/, "")
    if (existingBase === rawArg) {
      console.error(`Error: content/posts/${existing} already uses filename "${existingBase}".`)
      process.exit(1)
    }
    const content = fs.readFileSync(path.join(postsDir, existing), "utf8")
    const fmMatch = content.match(/^---\r?\n([\s\S]*?)\r?\n---/)
    const slugMatch = fmMatch?.[1].match(/^slug:\s*["']?([^"'\r\n]+)["']?\s*$/m)
    const existingSlug =
      slugMatch?.[1].trim() ||
      (existingBase.startsWith("_") ? existingBase.slice(1) : existingBase)
    if (existingSlug === slug) {
      console.error(`Error: content/posts/${existing} already claims slug "${slug}".`)
      process.exit(1)
    }
  }
}

if (!fs.existsSync(templatePath)) {
  console.error("Error: content/.template.mdx not found.")
  process.exit(1)
}

const updatedAt = new Date().toISOString().replace(/\.\d{3}Z$/, "Z")
const template = fs.readFileSync(templatePath, "utf8")
const rendered = template
  .replace(/^slug:.*$/m, `slug: ${slug}`)
  .replace(/^title:.*$/m, "title: TODO")
  .replace(/^status:.*$/m, "status: draft")
  .replace(/^updatedAt:.*$/m, `updatedAt: ${updatedAt}`)

fs.mkdirSync(postsDir, { recursive: true })
try {
  fs.writeFileSync(targetPath, rendered, { encoding: "utf8", flag: "wx" })
} catch (err) {
  if (err && typeof err === "object" && "code" in err && err.code === "EEXIST") {
    console.error(`Error: content/posts/${filename} already exists.`)
    process.exit(1)
  }
  throw err
}

console.log(`Created content/posts/${filename}`)
if (isUnderscored) {
  console.log(
    `Note: leading \`_\` kept on the filename for a permanent draft/example, ` +
      `stripped in frontmatter (\`slug: ${slug}\`).`
  )
}
console.log(
  "\nNext steps:\n" +
    "  1. Read content/README.md for frontmatter rules, component limits, and MDX gotchas.\n" +
    `  2. Replace TODO fields and draft your post in content/posts/${filename}.\n` +
    "  3. Validate: npm run post:check\n" +
    `  4. Preview locally: BLOG_SHOW_DRAFTS=1 npm run dev  ->  /blog/${slug}/ and /blog/${slug}/read/`
)
