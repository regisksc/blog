# Motion is gated in JavaScript

Whether motion runs is decided in code, not by a stylesheet. The effects are animation-frame loops that paint to a canvas or rewrite DOM text, so there is no CSS animation for a `prefers-reduced-motion` rule to shorten; the loop itself has to decline to start.

## Considered options

- **A CSS override alone.** The standard advice, one rule, no JavaScript — and ineffective against the effects that actually move.
- **A media-query listener inside every effect.** Works, but scatters the same logic and lets the effects drift apart.
- **A shared hook every effect consults (chosen direction).** The decision lives in one place and every effect honours the same answer.

## Consequences

A CSS block remains in place and covers the transitions it can reach; it is not what makes the effects accessible. Today the hook is the intended gate but not the only one — at least one effect still queries the media query itself — so converging on the hook is outstanding work, and an effect that reads the media query directly is drift rather than a second valid pattern.
