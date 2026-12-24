---
'svelte-tiler': minor
---

- [BREAKING] Tile components are now keyed by tile object identity. `TileProps` no longer includes `index` or a bindable `tile`, and the `child` snippet receives the child `Tile` instead of an index. `TilerContext.registerTile` now returns a dispose callback; `TileRenderer` mounts one component instance per tile and disposes its registration on unmount.
- [BREAKING] The `stabs` tile replaces its `empty` option/snippet with a `content` wrapper snippet `(renderContent, tile, parent)`. Its `bar` snippet no longer receives an index. The `leaf` snippet no longer receives an index either.
- [BREAKING] Tile drag sources are removed immediately, while structural normalization (`ctx.remove`/`ctx.replace` from `onRemoveChild`) is deferred until the DnD operation finishes. `createDropOverlay` `accepts` now receives only tile data; `onDrop` receives `source: TileDragSourceInfo | undefined` instead of a raw draggable, and `getTargetTileId` is removed. `ctx.isOwnChild`, `ctx.getDropOperation`, and `ctx.withDropOperation` are removed.
