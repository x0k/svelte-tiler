---
'svelte-tiler': minor
---

Implement the `stabs` tile and add `dragAndDrop`, `createTileSortable`, and `createTileTypeGuard` helpers for building sortable tile bars with `@x0k/svelte-dnd`. `stabs` uses a `content` wrapper snippet `(renderContent, tile, parent)` for content layout and empty states; its `bar` snippet receives `(tile, parent)`.
