# The site is a static export

`next.config.mjs` sets `output: 'export'`, so the build emits files and nothing else. There is no server at runtime, which removes server-side rendering, incremental regeneration, route handlers, and middleware from the design space entirely.

## Considered options

- **Server-rendered hosting.** Would allow per-request rendering and an API surface, at the cost of running and paying for a process this site has no need for.
- **Incremental static regeneration.** Would update pages without a rebuild, but needs a server to revalidate, so it is unavailable here.
- **Static export (chosen).** Cheapest to host, nothing to keep alive, and correct for content that changes only when the author commits it.

## Consequences

Anything that looks like a server feature is out of scope until this decision is superseded: no route handlers, no scheduled refresh, no per-visitor personalization beyond what runs in the browser. Skills and patterns written for server-rendered Next.js apps do not apply to this repo, and their absence is intentional.
