import fs from "fs"
import path from "path"
import { fileURLToPath } from "url"
import satori from "satori"
import sharp from "sharp"
import { DEFAULT_CONTENT_DIR, loadRawPublishedPosts } from "../lib/blog/post-core.mjs"

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const REPO_ROOT = path.resolve(__dirname, "..")
const SITE_DATA_PATH = path.join(REPO_ROOT, "lib/site-data.json")
const DEFAULT_OUT_DIR = path.join(REPO_ROOT, "out/og")

const FONT_REGULAR_PATH = path.join(
  REPO_ROOT,
  "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2"
)
const FONT_BOLD_PATH = path.join(
  REPO_ROOT,
  "node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2"
)

export const OG_WIDTH = 1200
export const OG_HEIGHT = 630

let cachedFonts = null
let cachedSiteData = null

function loadSiteData() {
  if (!cachedSiteData) {
    cachedSiteData = JSON.parse(fs.readFileSync(SITE_DATA_PATH, "utf8"))
  }
  return cachedSiteData
}

function loadFonts() {
  if (!cachedFonts) {
    cachedFonts = [
      {
        name: "JetBrains Mono",
        data: fs.readFileSync(FONT_REGULAR_PATH),
        weight: 400,
        style: "normal",
      },
      {
        name: "JetBrains Mono",
        data: fs.readFileSync(FONT_BOLD_PATH),
        weight: 700,
        style: "normal",
      },
    ]
  }
  return cachedFonts
}

function clampText(text, maxLength) {
  const normalized = String(text ?? "").replace(/\s+/g, " ").trim()
  if (normalized.length <= maxLength) return normalized
  const slice = normalized.slice(0, maxLength - 1)
  const lastSpace = slice.lastIndexOf(" ")
  const trimmed = lastSpace > maxLength * 0.6 ? slice.slice(0, lastSpace) : slice
  return `${trimmed.trim()}…`
}

function h(type, style, children) {
  return {
    type,
    props: {
      style,
      children,
    },
  }
}

/**
 * @param {{
 *   prompt: string
 *   eyebrow: string
 *   title: string
 *   subtitle: string
 *   tags?: string[]
 *   siteHost: string
 *   footerPath?: string
 *   footerMeta?: string
 * }} input
 */
export function buildOgMarkup({
  prompt,
  eyebrow,
  title,
  subtitle,
  tags = [],
  siteHost,
  footerPath = "",
  footerMeta = "static export",
}) {
  const safeTags = Array.isArray(tags) ? tags : []
  const visibleTags = safeTags.slice(0, 4)
  const titleText = clampText(title, 68)
  const subtitleText = clampText(subtitle, 200)
  const titleSize = titleText.length > 42 ? 44 : 56
  const pad = 40

  return h(
    "div",
    {
      display: "flex",
      width: OG_WIDTH,
      height: OG_HEIGHT,
      backgroundColor: "#0a0a0a",
      padding: `${pad}px`,
      boxSizing: "border-box",
      fontFamily: "JetBrains Mono",
      color: "#f3f4f6",
    },
    [
      h(
        "div",
        {
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: OG_WIDTH - pad * 2,
          height: OG_HEIGHT - pad * 2,
          backgroundColor: "#0f1210",
          border: "1px solid #223328",
          borderRadius: "10px",
          overflow: "hidden",
        },
        [
          // Terminal chrome title bar
          h(
            "div",
            {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "18px 28px",
              borderBottom: "1px solid #1e2d24",
              backgroundColor: "#0c0f0d",
            },
            [
              h(
                "div",
                {
                  display: "flex",
                  alignItems: "center",
                  fontSize: "20px",
                  color: "#9ca3af",
                },
                [
                  h("span", { color: "#22c55e", marginRight: "12px", fontWeight: 700 }, "$"),
                  h("span", { color: "#d1d5db" }, clampText(prompt, 72)),
                ]
              ),
              h(
                "div",
                {
                  display: "flex",
                  alignItems: "center",
                  gap: "10px",
                },
                [
                  h("div", {
                    display: "flex",
                    width: "12px",
                    height: "12px",
                    borderRadius: "999px",
                    backgroundColor: "#26332b",
                  }, ""),
                  h("div", {
                    display: "flex",
                    width: "12px",
                    height: "12px",
                    borderRadius: "999px",
                    backgroundColor: "#26332b",
                  }, ""),
                  h("div", {
                    display: "flex",
                    width: "12px",
                    height: "12px",
                    borderRadius: "999px",
                    backgroundColor: "#22c55e",
                  }, ""),
                ]
              ),
            ]
          ),

          // Main card content
          h(
            "div",
            {
              display: "flex",
              flexDirection: "column",
              justifyContent: "center",
              flexGrow: 1,
              padding: "44px 48px",
            },
            [
              h(
                "div",
                {
                  display: "flex",
                  alignItems: "center",
                  fontSize: "18px",
                  fontWeight: 700,
                  color: "#22c55e",
                  letterSpacing: "0.08em",
                  marginBottom: "22px",
                },
                [
                  h("div", {
                    display: "flex",
                    width: "26px",
                    height: "2px",
                    backgroundColor: "#22c55e",
                    marginRight: "14px",
                  }, ""),
                  h("span", {}, eyebrow),
                ]
              ),
              h(
                "div",
                {
                  display: "flex",
                  fontSize: `${titleSize}px`,
                  fontWeight: 700,
                  lineHeight: 1.16,
                  color: "#f9fafb",
                  marginBottom: "22px",
                },
                titleText
              ),
              h(
                "div",
                {
                  display: "flex",
                  fontSize: "22px",
                  fontWeight: 400,
                  lineHeight: 1.45,
                  color: "#9ca3af",
                  maxWidth: "980px",
                },
                subtitleText
              ),
              visibleTags.length > 0
                ? h(
                    "div",
                    {
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "12px",
                      marginTop: "30px",
                    },
                    visibleTags.map((tag) =>
                      h(
                        "div",
                        {
                          display: "flex",
                          fontSize: "16px",
                          color: "#86efac",
                          backgroundColor: "#132219",
                          border: "1px solid #1f3d2a",
                          borderRadius: "4px",
                          padding: "6px 14px",
                        },
                        `#${tag}`
                      )
                    )
                  )
                : h("div", { display: "flex" }, ""),
            ]
          ),

          // Status bar footer
          h(
            "div",
            {
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "18px 48px",
              borderTop: "1px solid #1e2d24",
              backgroundColor: "#0c0f0d",
              fontSize: "18px",
            },
            [
              h(
                "div",
                {
                  display: "flex",
                  alignItems: "center",
                  color: "#d1d5db",
                },
                [
                  h("span", { color: "#22c55e", marginRight: "10px", fontWeight: 700 }, ">"),
                  h("span", {}, `${siteHost}${footerPath}`),
                ]
              ),
              h(
                "div",
                {
                  display: "flex",
                  alignItems: "center",
                  color: "#6b7280",
                },
                footerMeta
              ),
            ]
          ),
        ]
      ),
    ]
  )
}

async function renderCardToPng(markup, outPath) {
  const svg = await satori(markup, {
    width: OG_WIDTH,
    height: OG_HEIGHT,
    fonts: loadFonts(),
  })
  const pngBuffer = await sharp(Buffer.from(svg)).png().toBuffer()
  fs.writeFileSync(outPath, pngBuffer)
  return outPath
}

function formatDateStamp(iso) {
  return String(iso ?? "").slice(0, 10) || "BLOG"
}

export async function generateOgImages({
  contentDir = DEFAULT_CONTENT_DIR,
  outDir = DEFAULT_OUT_DIR,
  now = new Date(),
} = {}) {
  const siteData = loadSiteData()
  const posts = loadRawPublishedPosts({ contentDir, now })

  fs.mkdirSync(outDir, { recursive: true })

  const emitted = []
  const expectedFiles = new Set(["default.png", ...posts.map((p) => `${p.slug}.png`)])

  // Remove stale PNG cards so unpublished/drafted posts never linger locally.
  for (const entry of fs.readdirSync(outDir)) {
    if (entry.endsWith(".png") && !expectedFiles.has(entry)) {
      fs.unlinkSync(path.join(outDir, entry))
    }
  }

  const defaultMarkup = buildOgMarkup({
    prompt: "regis@dev ~ $ whoami",
    eyebrow: "PORTFOLIO // SR. MOBILE ENGINEER",
    title: siteData.siteName,
    subtitle: siteData.siteDescription,
    tags: ["flutter", "swift", "kotlin", "offline-first"],
    siteHost: siteData.siteHost,
    footerMeta: "terminal portfolio & blog",
  })
  emitted.push(await renderCardToPng(defaultMarkup, path.join(outDir, "default.png")))

  for (const post of posts) {
    const markup = buildOgMarkup({
      prompt: `regis@dev ~/blog $ cat ${post.slug}.md`,
      eyebrow: `POST // ${formatDateStamp(post.publishedAt ?? post.updatedAt)}`,
      title: post.title,
      subtitle: post.subtitle || post.excerpt,
      tags: post.tags,
      siteHost: siteData.siteHost,
      footerPath: `/blog/${post.slug}`,
      footerMeta: post.authors?.[0] ?? siteData.siteName,
    })
    emitted.push(await renderCardToPng(markup, path.join(outDir, `${post.slug}.png`)))
  }

  return emitted
}

const isCli =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)

if (isCli) {
  const files = await generateOgImages()
  console.log(`Generated ${files.length} OG image(s) in out/og/`)
  for (const file of files) {
    const size = fs.statSync(file).size
    console.log(`  ${path.relative(REPO_ROOT, file)} (${size} bytes)`)
  }
}
