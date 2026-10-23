# The post model carries fields the interface does not read yet

The post model exposes a table of contents, word count, series, cover image, and canonical URL, and no component currently renders any of them. That looks like dead data to anyone auditing the repo, and the obvious cleanup is to delete the fields.

They stay. The schema already validates a cover image's alt text and dimensions, the table of contents is collected as a by-product of rendering, and each field corresponds to a surface a blog predictably grows — a series index, per-post canonical URLs, a reading-progress indicator. Deleting them would remove validation that is currently doing real work and force the model to be reopened for the same reasons.

## Consequences

The fields cost a small amount of work per build and must keep being validated; if one goes three changes without a consumer, delete it rather than carrying it indefinitely.
