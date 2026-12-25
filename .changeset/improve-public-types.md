---
'svelte-tiler': minor
---

[BREAKING] Improve public tile types and inference:

- Tile modules now expose their concrete type as `Tile` (`Leaf.Tile`, `Split.Tile`, `Tabs.Tile`, `STabs.Tile`) instead of registering through `TileRegistry`/`Tiles`.
- Definitions are passed as a list of tile modules (`definitions={[Leaf, Tabs]}`). Each definition exposes `TILE_TYPE`, and `TileDefinitions` is `readonly TileDefinition<any>[]`.
- Generic public types no longer have defaults and require explicit type arguments; `TileBase` now takes both the tile type and insert keys.
- `TilerContext` infers its tile union from the definitions list, and DnD helpers infer concrete tiles from their context and options.
- `createDropOverlay` requires `resolve` unless `Action` is `DropParts`; `DropOverlay` defaults `Action` to `DropParts`.
- `createTileSortable` and `SortableList` require a context whose `dnd` type is `TileSortableDnd` (a platform with `layoutRectOf`); `SortableList` takes that context as a `ctx` prop.
- `TileType` is now `Tile['type']` (`string`) instead of a global registry-key union; `TileTypes<Definitions>` gives the union for a definitions list.
- `getTilerContext()` takes no type arguments and returns the broad context; `setTilerContext(ctx)` installs a concrete context.
- `createTileTypeGuard` now takes a tile module and checks its exported `TILE_TYPE` discriminator.

See the [migration guide](docs/migration-types.md) for before/after examples and the full mapping.
