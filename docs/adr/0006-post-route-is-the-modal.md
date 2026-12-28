# The post route is the modal

`/blog/<slug>/` renders the post modal directly inside the blog shell, with post summaries provided by the layout and `trailingSlash: true` in `next.config.mjs`. `/blog/<slug>/read/` renders the standalone full-page reader. Both routes exist as real static HTML files emitted at build time.

## Considered options

- **Next.js intercepting routes (`(.)[slug]`).** Requires server-side routing semantics and is unsupported under `output: 'export'`.
- **Fetching JSON post fragments on the client.** Cannot carry compiled MDX or interactive React components without falling back to browser compilation or raw HTML.
- **Route-as-modal with layout summaries and `trailingSlash: true` (chosen).** Ships full server HTML on first load, preserves shareable modal and reader URLs, and works on any static host.

## Consequences

Post bodies stay out of the shared layout payload because only post summaries travel through the layout. Every published post emits two static routes (`/blog/<slug>/` and `/blog/<slug>/read/`). Navigation between index, modal, and reader relies on standard static links with trailing slashes.
