---
'svelte-tiler': minor
---

Allow creating layouts outside Svelte components. Each standard tile now provides an independent `create` function and `setup` for installing runtime tile data into context; `setContext` is exported for installing context manually when layouts are created separately.
