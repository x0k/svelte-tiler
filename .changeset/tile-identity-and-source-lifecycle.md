---
'svelte-tiler': minor
---

- [BREAKING] Tile components are now keyed by tile object identity. `TileProps` no longer includes `index` or a bindable `tile`, and the `child` snippet receives the child `Tile` instead of an index. `TilerContext.registerTile` now takes the tile depth and returns a dispose callback; each `Tile` object must be mounted at most once per `TilerContext`.
- [BREAKING] The `leaf` snippet no longer receives an index; it receives `(tile, parent)`.
- [BREAKING] Removing a dragged tile now detaches the source immediately while structural normalization (`ctx.remove`/`ctx.replace` from `onRemoveChild`) is deferred until the DnD operation finishes. Custom logic can run on operation completion via `subscribeTileDropFinish`.
