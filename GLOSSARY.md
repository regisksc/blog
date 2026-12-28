# Regis blog

A static personal blog published from markdown, presented through a terminal-emulator interface whose commands and colour themes are part of the product.

## Language

### Publishing

**Post**:
A markdown document with validated frontmatter that the site can publish as a page.
_Avoid_: article, entry, note

**Status**:
Where a Post sits in its lifecycle: draft, published, or scheduled.
_Avoid_: state, visibility, publish flag

**Scheduled**:
A Status whose publish time is in the future; once that time passes, the build treats the Post as published.
_Avoid_: queued, delayed, pending

**Frontmatter**:
The structured block at the top of a Post that the build validates before anything else runs.
_Avoid_: metadata, header, preamble

**Excerpt**:
The short summary shown beside a Post in the index, falling back to the opening of the body when none is written.
_Avoid_: summary, teaser, description, blurb

**Reading time**:
Minutes to read a Post at two hundred words per minute, never less than one.
_Avoid_: read duration, read time, duration

**Slug**:
The kebab-case identifier that forms a Post's URL.
_Avoid_: id, path, permalink, handle

**Tag**:
A normalized kebab-case label used to facet the post index.
_Avoid_: category, label, keyword, topic

**Table of contents**:
The ordered list of a Post's headings, collected while the markdown is rendered.
_Avoid_: outline, index, anchors

**Post summary**:
A Post without its raw body, safe to pass across layouts and client components.
_Avoid_: metadata object, post card, preview item

**Post component**:
A React component registered in the closed MDX registry that authors may place inside an MDX Post.
_Avoid_: shortcode, widget, embed, plugin

**Draft preview**:
Local development mode (`NODE_ENV=development` and `BLOG_SHOW_DRAFTS=1`) that includes draft Posts in the loader; never active in production builds.
_Avoid_: preview deploy, staging mode, unpublished view

**Reader page**:
The standalone full-page route for a Post at `/blog/<slug>/read/`.
_Avoid_: full view, standalone article, permalink page

### Terminal interface

**Command**:
A text instruction typed into the terminal that produces output in the scrollback.
_Avoid_: action, query, request, input

**Static command**:
A Command whose output depends only on what was typed, resolved without consulting session state.
_Avoid_: pure command, simple command, builtin

**Stateful command**:
A Command whose output depends on session state or on which triggers came before it.
_Avoid_: dynamic command, session command, mutating command

**Secret command**:
An undocumented Command that appears in neither help nor tab completion.
_Avoid_: hidden command, undocumented command, easter egg

**Easter egg**:
A surprise behaviour that a Secret command fires, such as the matrix rain.
_Avoid_: secret, gimmick, joke

**Session state**:
Mutable state that lives for a single page visit and resets on reload.
_Avoid_: global state, app state, store, cache

**Section**:
One of the areas the terminal can display: about, experience, contact, lab, or blog.
_Avoid_: page, view, tab, route, screen

**Theme**:
One of the colour palettes the terminal cycles through.
_Avoid_: colour scheme, palette, skin, mode

**Scrollback**:
The area above the input where command output accumulates.
_Avoid_: output log, history, transcript, console

**Fragment explosion**:
The transition that breaks text into fragments and scatters them.
_Avoid_: particle effect, shatter, burst, dissolve
