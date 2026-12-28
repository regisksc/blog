import { describe, expect, it } from "vitest"
import {
  DEFAULT_OG_IMAGE_PATH,
  OG_IMAGE_HEIGHT,
  OG_IMAGE_WIDTH,
  SITE_HOST,
  SITE_PROFILES,
  SITE_URL,
  VERIFIED_SAME_AS,
  absoluteUrl,
  buildAlternates,
  getPostCanonicalUrl,
  getPostOgImage,
} from "./site"

describe("site config", () => {
  it("keeps verified sameAs limited to public GitHub and LinkedIn profiles", () => {
    expect(VERIFIED_SAME_AS).toEqual([
      "https://github.com/regisksc",
      "https://linkedin.com/in/regis-kian",
    ])
    for (const url of VERIFIED_SAME_AS) {
      expect(url).not.toMatch(/wa\.me|tel:|mailto:|@gmail/i)
    }
    expect(SITE_PROFILES.github).toBe("https://github.com/regisksc")
    expect(SITE_PROFILES.linkedin).toBe("https://linkedin.com/in/regis-kian")
    expect(new URL(SITE_URL).host).toBe(SITE_HOST)
  })

  it("builds absolute URLs from SITE_URL", () => {
    expect(absoluteUrl("/")).toBe("https://regis.isroot.in/")
    expect(absoluteUrl("/blog")).toBe("https://regis.isroot.in/blog")
    expect(absoluteUrl("og/default.png")).toBe("https://regis.isroot.in/og/default.png")
    expect(absoluteUrl("https://example.com/custom")).toBe("https://example.com/custom")
  })

  it("honors post.canonicalUrl and defaults to SITE_URL/blog/<slug>", () => {
    expect(getPostCanonicalUrl({ slug: "hello-blog" })).toBe(
      "https://regis.isroot.in/blog/hello-blog"
    )
    expect(
      getPostCanonicalUrl({
        slug: "hello-blog",
        canonicalUrl: "https://example.com/repost",
      })
    ).toBe("https://example.com/repost")
  })

  it("prefers post.coverImage, falls back to /og/<slug>.png, and rejects stub icons", () => {
    expect(
      getPostOgImage({
        slug: "hello-blog",
        title: "Hello, Terminal",
      })
    ).toEqual({
      url: "/og/hello-blog.png",
      width: OG_IMAGE_WIDTH,
      height: OG_IMAGE_HEIGHT,
      alt: "Hello, Terminal",
    })

    expect(
      getPostOgImage({
        slug: "hello-blog",
        title: "Hello, Terminal",
        coverImage: {
          src: "/images/hello-cover.png",
          alt: "Custom cover",
          width: 1600,
          height: 900,
        },
      })
    ).toEqual({
      url: "/images/hello-cover.png",
      width: 1600,
      height: 900,
      alt: "Custom cover",
    })

    for (const stub of [
      "/apple-icon.png",
      "/icon-dark-32x32.png",
      "/icon-light-32x32.png",
      "/resume.pdf",
      "https://regis.isroot.in/apple-icon.png",
    ]) {
      expect(
        getPostOgImage({
          slug: "hello-blog",
          title: "Hello, Terminal",
          coverImage: { src: stub, alt: "Stub icon" },
        })
      ).toEqual({
        url: "/og/hello-blog.png",
        width: OG_IMAGE_WIDTH,
        height: OG_IMAGE_HEIGHT,
        alt: "Hello, Terminal",
      })
    }

    expect(DEFAULT_OG_IMAGE_PATH).toBe("/og/default.png")
  })

  it("merges alternates cleanly", () => {
    expect(buildAlternates({ canonical: "/blog" })).toEqual({ canonical: "/blog" })
    expect(
      buildAlternates({
        canonical: "/blog",
        types: { "application/rss+xml": "/rss.xml" },
      })
    ).toEqual({
      canonical: "/blog",
      types: { "application/rss+xml": "/rss.xml" },
    })
  })
})
