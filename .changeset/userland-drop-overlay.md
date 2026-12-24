---
'svelte-tiler': minor
---

Add depth-aware tile target resolution via `createTileTargetResolver(ctx)` and a headless `DropOverlay` component for building tile drop behavior in userland, including configurable grid/custom resolvers. `TilerContext` now reads its options lazily, so it can be created before its DnD context.

Updates the `@x0k/svelte-dnd` peer dependency to `^0.10.0` for the single-options-object detector API.
