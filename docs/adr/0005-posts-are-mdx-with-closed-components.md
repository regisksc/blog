# Posts are MDX with a closed component registry

Posts are authored in MDX (with legacy `.md` supported) and compiled at build time against a closed registry exported from `components/blog/mdx/registry.tsx`. Every post must pass build-time compilation and static-markup rendering through that registry before it ships.

## Considered options

- **Browser-side MDX rendering.** Ships a compiler to every visitor, delays first paint, and turns syntax or component mistakes into runtime errors.
- **Raw HTML embedded in Markdown.** Lets anything into the page with no schema, no type checking, and no shared styling or accessibility contract.
- **Open component imports inside posts.** Lets posts pull arbitrary modules into the content layer, coupling prose to app internals and breaking static analysis.
- **MDX with a closed registry compiled at build (chosen).** Keeps posts declarative, catches unknown components and render errors at build time, and ships server HTML for static components.

## Consequences

Adding a reusable post element requires registering it in `components/blog/mdx/registry.tsx` in its own code change with a test. Interactive demos live under `components/blog/mdx/demos/` and hydrate only where used. Posts stay portable and predictable because their full component surface fits in one file.
