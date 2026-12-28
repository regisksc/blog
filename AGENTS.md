# Project rules

- One commit = one real logical change. No comment-only or whitespace-only commits.
- Commit subjects: short, imperative, Conventional Commits.
- No `and` in commit subjects.
- Author every commit as `regisksc <41172158+regisksc@users.noreply.github.com>`.
- Real diffs only — each commit must align with its subject.

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `regisksc/blog`, driven by the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical triage roles, label strings equal to their names. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` plus `docs/adr/` at the repo root. See `docs/agents/domain.md`.

### Writing posts

Draft or edit a blog post using `.claude/skills/blog-post/SKILL.md`. Frontmatter, component limits, image rules, and MDX gotchas live in `content/README.md`.
