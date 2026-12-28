# Authoring blog posts

Canonical rules for drafting, validating, and publishing posts in `content/posts/`.

## Files and naming

- New posts live at `content/posts/<slug>.mdx`.
- `<slug>` is lowercase kebab-case (`/^[a-z0-9]+(?:-[a-z0-9]+)*$/`) and must match the frontmatter `slug`.
- Prefix permanent draft or example files with `_` (for example `content/posts/_draft-post.md`). `npm run post:new -- _<slug>` accepts a leading `_`, keeps it on the filename (`content/posts/_<slug>.mdx`), and strips it automatically in frontmatter (`slug: <slug>`). Routes and image prefixes always use the frontmatter `slug` without `_`.
- Legacy `.md` files remain supported. Prefer `.mdx` for new posts via `npm run post:new -- <slug>`.
- Dotfiles (such as `.template.mdx`) are ignored by the loader and content check.

## Frontmatter schema

Validated strictly by `postFrontmatterSchema` in `lib/blog/schema.ts`. Unknown keys fail the build.

| Field | Type | Required | Rule | Example |
| --- | --- | --- | --- | --- |
| `slug` | `string` | Yes | Kebab-case (`a-z0-9` + `-`); matches filename unless prefixed with `_` | `offline-sync-notes` |
| `title` | `string` | Yes | Non-empty, `<= 80` chars | `Designing Offline Sync` |
| `subtitle` | `string` | No | Optional kicker line | `Notes from unreliable mobile links` |
| `excerpt` | `string` | No | Shown in index; `post:check` enforces `<= 160` chars when set | `How a write-ahead queue keeps edits safe offline.` |
| `status` | enum | No | `draft` \| `scheduled` \| `published` \| `archived` (default `draft`) | `draft` |
| `publishedAt` | ISO 8601 UTC | When `published` | Format `YYYY-MM-DDTHH:MM:SSZ` (ms optional) | `2026-01-15T09:00:00Z` |
| `scheduledFor` | ISO 8601 UTC | When `scheduled` | Format `YYYY-MM-DDTHH:MM:SSZ` (ms optional) | `2026-02-01T09:00:00Z` |
| `updatedAt` | ISO 8601 UTC | Yes | Format `YYYY-MM-DDTHH:MM:SSZ` (ms optional) | `2026-01-15T09:00:00Z` |
| `tags` | `string[]` | Yes | 1–8 non-empty entries; normalized to unique kebab-case | `[mobile, offline]` |
| `series` | `{ name, order }` | No | Strict object; `name` non-empty, `order` positive int | `{ name: "Sync", order: 1 }` |
| `coverImage` | object | No | `{ src, alt, caption?, width?, height? }`; `src` & `alt` required; dims positive int | `{ src: "/blog/my-post/cover.png", alt: "Queue diagram" }` |
| `canonicalUrl` | URL string | No | Valid URL | `https://example.com/post` |
| `featured` | `boolean` | No | Pins post to top of index | `false` |
| `authors` | `string[]` | No | Non-empty strings; defaults to `["Regis Kian"]` | `["Regis Kian"]` |

## Status lifecycle

`draft` -> `scheduled` -> `published` -> `archived`

- **`draft`**: excluded from production builds. Visible locally only when `NODE_ENV=development` and `BLOG_SHOW_DRAFTS=1` (`BLOG_SHOW_DRAFTS=1 npm run dev`).
- **`scheduled`**: treated as `published` on the first build whose clock is at or after `scheduledFor`.
- **`published`**: included in the index, modal route (`/blog/<slug>/`), and reader route (`/blog/<slug>/read/`). Requires `publishedAt`.
- **`archived`**: excluded from published routes and index.

## Body structure

- Start with an opening hook paragraph with no heading.
- Use `##` sections (one idea per section) and `###` at most.
- Omit `# ` H1 headings in the body; the page template renders the post title.
- Give every opening fenced code block (```` ``` ```` or `~~~`) a language identifier (for example `ts`, `bash`, `dart`, `mermaid`).

## Images

- Store images under `public/blog/<slug>/` (using the frontmatter `slug` without any leading `_` for permanent drafts).
- Reference them with root-absolute paths: `/blog/<slug>/<file>`.
- Provide non-empty alt text on every markdown image (`![alt](/blog/<slug>/file.png)`) and JSX `<img src="/blog/<slug>/file.png" alt="..." />`.
- `npm run post:check` fails on relative paths, wrong slug prefixes, missing files, or empty alt text.

## Component catalog

Posts use a closed component registry exported from `components/blog/mdx/registry.tsx`.

### `Callout`

Server component, no JS, renders with `role="note"`. Automatically renders the prefix `▎ NOTE` / `▎ TIP` / `▎ WARN` / `▎ DANGER`, joined with ` — ` when `title` is set.

- **Props**: `type?: "note" | "tip" | "warn" | "danger"` (default `"note"`), `title?: string`.
- **When to use**: highlight a key takeaway, caveat, or consequence without breaking reading flow.
- **Limits**: at most 1 per section. Use `danger` only for data loss or security risks.

```mdx
<Callout type="warn" title="Retry order matters">
Replay mutations in FIFO order or later writes can overwrite older merges.
</Callout>
```

### `Sidenote`

Zero-client-JS server component that renders an auto-numbered pure-CSS Tufte sidenote (right gutter on wide screens at `>= 72rem`, inline checkbox toggle on narrow screens) using React's server-safe `useId()`.

- **Props**: children only.
- **When to use**: optional tangential context, citations, or brief clarifications.
- **Limits**: under 280 characters. Asides only, never core content.

```mdx
Local writes succeed immediately.<Sidenote>Assuming IndexedDB or SQLite quota is not exhausted.</Sidenote>
```

### `Diagram` (fenced ```` ```mermaid ````)

Fenced `mermaid` code blocks compile automatically into `<Diagram chart="..." />` (lazy client-side render with `<pre>` fallback while loading, without JS, or on error). Works in both `.mdx` and `.md` posts. Although `Diagram` is exported in the registry for MDX compilation, always write fenced ```` ```mermaid ```` blocks rather than `<Diagram chart="..." />` directly.

- **When to use**: architecture flows or request/sync sequences that clarify relationships faster than prose.
- **Limits**: `flowchart` or `sequenceDiagram` only; at most ~15 nodes.

````mdx
```mermaid
flowchart LR
  UI --> LocalDB --> SyncQueue --> API
```
````

### `OfflineQueueDemo`

Client interactive demo wrapped in `data-mdx-demo` with three controls: online/offline toggle, `Enqueue mutation` button, and `Flush queue` button (plus auto-flush on reconnect).

- **Props**: none.
- **When to use**: demonstrate offline-first queue behavior inline.
- **Limits**: use only interactive demos already exported in `components/blog/mdx/registry.tsx`.

```mdx
<OfflineQueueDemo />
```

## Adding a new demo

1. Create the component under `components/blog/mdx/demos/`.
2. Export it in `mdxComponents` in `components/blog/mdx/registry.tsx`.
3. Add a focused test beside the component.
4. Land the demo in its own commit before referencing it from a post.

## MDX gotchas

- Escape literal `{`, `}`, and `<` in prose (or wrap them in backtick code spans).
- JSX attributes accept quoted strings (`title="Note"`) or `{...}` expressions (`count={3}`).
- Leave blank lines above and below block components (`<Callout>`, `<OfflineQueueDemo />`, fenced code blocks) so markdown inside them parses cleanly.
- Use MDX comments `{/* comment */}` in `.mdx` files; HTML comments `<!-- comment -->` fail MDX parsing.

## Pre-publish checklist

- `slug` matches the filename (except `_`-prefixed drafts).
- `title` is `<= 80` chars; `excerpt` is `<= 160` chars.
- `tags` contains 1–8 kebab-case tags (check the vocabulary printed by `npm run post:check`; new kebab tags are allowed).
- Every image lives under `public/blog/<slug>/` (frontmatter `slug`, no leading `_`) and has non-empty alt text.
- Component limits are respected (`Callout` <= 1/section, `Sidenote` < 280 chars, `mermaid` flowchart/sequence <= ~15 nodes).
- `npm run post:check` passes.
- Checked locally with `BLOG_SHOW_DRAFTS=1 npm run dev` at `/blog/<slug>/`, `/blog/<slug>/read/`, and mobile width 390px.
- Regis has explicitly approved setting `status: published` and `publishedAt`.
