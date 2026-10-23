# Architecture and principles

This repo is a writing-first static blog, not a platform, so its architecture is deliberately small and its written principles codify the patterns the code already uses rather than prescribing a target shape. Enforcement is prose: review, not tooling, is what holds these patterns in place. The patterns below are commitments — code that breaks one is a defect, and code that merely differs in taste is not.

## Scope

These principles govern the whole repo. They are descriptive first and normative second: each one names a pattern that exists today, and the commitment is to keep it that way. New code is expected to extend these patterns, not replace them.

## Patterns we commit to

1. **Only server pages touch the filesystem.** Data loading happens in server components under `app/`; client components receive what they need as props or through a provider, and never read files or fetch content themselves.

2. **The content pipeline is linear and fails loudly.** Read the file, parse frontmatter, validate it against the schema, render markdown. Invalid frontmatter fails the build with an actionable message; it never degrades into a blank page at runtime.

3. **Cross-cutting UI signals travel through providers.** State shared across the terminal travels through context. The signal that fires on every animation frame travels through a ref instead, so it never provokes a render.

4. **Command dispatch is a pipeline, and vocabulary is mostly data.** A typed line first consults the static tables; anything that produces behaviour falls through to a switch that maps words to effects. Adding a word for an existing command means adding a table entry. Adding behaviour means adding a case.

5. **State that belongs to one visit stays in the module.** Anything that resets on reload lives in module-scope state rather than being threaded through React.

6. **Motion is gated in JavaScript.** Effects decide whether to run before they start a loop, because a media query has no animation to shorten in a canvas or ref-driven effect. A CSS media block covers the transitions it can reach.

7. **Tests live beside the code they cover**, named for the behaviour they pin.

8. **One flat root layout with a single `@/*` alias.** No nesting by layer, no second alias scheme.

## What is deliberately not enforced

There are no lint rules, CI gates, or coverage thresholds guarding the patterns above. This was chosen, not overlooked: the repo is small enough that review catches drift, and a gate that fails on prose-adjacent taste costs more than it saves. If a pattern here is worth a machine, add the check and supersede this section with a new ADR.

## Known ceilings

- **Each post page renders its content three times per build.** Accepted: the whole static-generation phase is about five seconds at three posts. Revisit when post count makes the build annoying, since a single memo would collapse it.
- **The dependency manifest drifts.** Three packages are imported but undeclared, resolving only through hoisting, and three are declared but unused. Carried as a known defect rather than a shape change.
- **One test is red**, failing on a missing provider rather than on the behaviour it means to pin.
- **Command vocabulary is split.** Static words live in tables; stateful words are matched in a switch, and the `clear` family is handled in two places.
- **Reduced-motion gating is inconsistent.** Some effects consult the shared hook, at least one queries the media query directly, and a CSS block runs alongside both.
