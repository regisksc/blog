---
name: blog-post
description: Draft, revise, validate, or prepare a blog post in this repo. Use when creating a new post, editing an existing draft or post under content/posts/, adding MDX components to a post, or preparing a post for publication.
---

# Blog post workflow

Follow these steps in order. `content/README.md` is the single source of truth for frontmatter, images, components, limits, and MDX gotchas.

1. Read `content/README.md`.
   - Done when you have the current frontmatter rules, component limits, and image rules in view.
2. Scaffold a new post with `npm run post:new -- <slug>` (skip when revising an existing file). For permanent drafts/examples, pass `_<slug>`: the filename keeps `_` (`content/posts/_<slug>.mdx`), while frontmatter `slug`, URLs (`/blog/<slug>/`, `/blog/<slug>/read/`), and image paths (`/blog/<slug>/`) omit `_`. Run `npm run post:check` once first (or inspect existing post frontmatter) if you want to reuse the current tag vocabulary.
   - Done when `content/posts/<filename>.mdx` exists with `status: draft` and a current UTC `updatedAt`.
3. Write the body: opening hook paragraph with no heading, then `##` sections (one idea each), `###` at most, no H1, and a language identifier on every fenced code block.
   - Done when every section maps to one idea and every fenced block names its language.
4. Insert components only from the closed catalog in `content/README.md`, honoring every when-to-use rule and limit.
   - Done when every component matches the catalog and stays inside its limit.
5. Apply `~/.shared-agent-skills/humanizer/SKILL.md`, then `~/.agents/skills/stop-slop/SKILL.md`, silently in place to `title`, `subtitle`, `excerpt`, body prose, `<Callout>` bodies, and `<Sidenote>` bodies (leave code blocks and Mermaid labels factual; do not paste audit drafts into the post).
   - Done when both passes are complete without changing technical facts or code.
6. Run `npm run post:check`.
   - Done when `post:check` exits 0 with zero errors.
7. Read `~/.agents/skills/browser-automation-routing/SKILL.md`, then start `BLOG_SHOW_DRAFTS=1 npm run dev -- -p <free-port>` (avoid occupied ports such as `3000`) and inspect `/blog/<slug>/` (modal), `/blog/<slug>/read/` (full reader), and mobile width `390px`. Use BrowserOS Neo for visual/390px checks and client-rendered Mermaid SVGs (Obscura blocks `localhost`). Stop the dev server afterward.
   - Done when all three views render cleanly with working diagrams/demos, readable code blocks, zero console errors, and no horizontal overflow.
8. Commit the draft on a task branch as `content: draft <slug>` (frontmatter `slug`, without leading `_`).
   - Done when `git status` is clean for the post change and the commit message matches `content: draft <slug>`.
9. Wait for Regis's explicit approval before setting `status: published` or `publishedAt`. Publish in a separate commit: `content: publish <slug>`.
   - Done when publication only happens after explicit approval and lives in its own commit.
