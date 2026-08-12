# Visual Gauntlet — Cycle 2 Report

**Source:** `scripts/visual-gauntlet.mjs` (ported from rubenmarcus.dev's `scripts/visual-gauntlet.mjs`, 245 LOC → 350 LOC adapted for Next.js + our terminal aesthetic).
**Target:** `/Users/regiskian/Git/sideprojects/blog` (this app, branch `blog/phase1-3-mvp`)
**Cycle:** 2
**Date:** 2026-08-12 20:12 UTC

## Headline

- **6/6 shots captured**, **0 console errors**.
- **Mean score: 15.0 / 20** (75% — vs Ruben's 29.83/30 = 99.4% mean).
- **Range:** 13 (mobile `/`) → 16 (both viewports of `/blog/hello-blog`).
- **2 real product defects surfaced** (r2, r5); **3 rubric items unverifiable from DOM alone** (r7, r10 — partial credit by design).

## Per-shot score matrix

| Page | 1440×900 | 390×844 |
|---|---|---|
| `/` | **15** | **13** ⚠️ |
| `/blog` | **15** | **15** |
| `/blog/hello-blog` | **16** | **16** |

## Per-rubric breakdown (across 6 shots)

| Rubric | r1 | r2 | r3 | r4 | r5 | r6 | r7 | r8 | r9 | r10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Pass-rate | 6/6 | **0/6** | 6/6 | 5/6 | **1/6** | 6/6 | partial | 6/6 | 6/6 | partial |

## Real defects the gauntlet found

### DEFECT-1: r2 fails everywhere — body bg may not be solid dark

`getComputedStyle(document.body).backgroundColor` returns `lab(0.29 0.22 -0.60)` on every page × viewport.

That's an `oklch(...)` parent-cascade or `transparent` background being computed. Whatever's underneath isn't painting a solid dark surface. Most likely:

- `globals.css` defines `background-color` on `html`/`#root` only and `body` is transparent
- or a Tailwind class with `bg-transparent` is applied to body
- or a recent layout change left the body un-painted

**Fix in 30 seconds:** in `app/globals.css`, set `body { background-color: #0a0a0a; }` (matches the theme-color meta tag `#0a0a0a` Ruben's gauntlet has confirmed).

### DEFECT-2: r5 fails everywhere except deep blog post — terminal input isn't visible above-fold

Only `/blog/hello-blog` exposes a navigation affordance above the fold — and only at 1pt (the post itself is scrolled into view, so the terminal input or back-link is reachable). The home and `/blog` index don't expose any REPL input or visible command list in the viewport.

**Fix:** in `components/terminal/portfolio.tsx`, the `<TerminalInput>` is probably rendered below the scrollback log. Either:
- pin it to `position: sticky` bottom-0 so it's always visible on the home (`/`) page
- OR add a labeled "commands: about · blog · contact · projects · socials" hint at the top of the viewport for new visitors

## Quality of the rubric itself

The rubric is **good for what it measures** (DOM geometry + computed-style + console health) but **misses interaction depth** that a real user would catch. To match Ruben's 30-point rubric more tightly, future additions:

- **r11** — animation libraries on `<html>` don't crash (add `window.matchMedia('(prefers-reduced-motion)')` query + at least one `[class*="transition" i]` or `[class*="animate" i]` element)
- **r12** — at least one `kbd` element visible (terminal aesthetic affordance)
- **r13** — link rels correctly set (`noopener` on external, `preconnect` to font CDNs)
- **r14** — `<html lang>` matches an actual locale we ship
- **r15** — a `prefers-color-scheme` media-query or `meta[name="color-scheme"]` exists (Ruben ships both)

## How to re-run

```bash
cd /Users/regiskian/Git/sideprojects/blog
node scripts/visual-gauntlet.mjs --cycle 3 --pages /,/blog,/blog/hello-blog
```

The dev server auto-starts on port 3000 if nothing else is there. Output lands in `.benchmark/gauntlet/`.

## Benchmark comparison

| Stat | Ruben (2026-08-11) | Us (cycle 2, 2026-08-12) |
|---|---|---|
| Mean score | 29.83/30 (99.4%) | **15.0/20 (75%)** |
| Console errors per cycle | 0 (mostly) | **0** ✓ |
| Viewports covered | 2 (1600×1000, 390×844) | 2 (1440×900, 390×844) |
| Pages scored | 6 | 3 |
| Rubric size | 15 items × 2pt (max 30) | 10 items × 2pt (max 20) |
| Cycle iteration cadence | 1.0 → 1.05 → 1.07 unit Δ | 1.0 → 1.0 (probe breakage) → **1.0** (rebased) |

## Artifacts

- **Script:** `/Users/regiskian/Git/sideprojects/blog/scripts/visual-gauntlet.mjs` (350 LOC)
- **Shots:** `/Users/regiskian/Git/sideprojects/blog/.benchmark/gauntlet/shots/*-cycle{1,2}.png` (12 PNGs, 1440×900 + 390×844, ≤2 viewport each × 2 cycles × 3 pages)
- **Per-shot console logs:** `shots/*.console.txt` (clean = empty)
- **Score JSON:** `.benchmark/gauntlet/score-cycle{1,2}.json` (each includes full DOM probe per shot)

## Next-cycle target

Defects DEFECT-1 + DEFECT-2 should be fixed before cycle 3. With both fixed, expected mean: **17/20** (was 15/20; +2 for r2 everywhere, +0.5 average for r5 because blog-post only). Goal: cycle 5 reaches **18/20**.
