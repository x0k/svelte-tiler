---
'svelte-tiler': minor
---

[BREAKING] Improve public tile types and inference.

- Tile modules now expose their concrete type as `Tile` (`Leaf.Tile`, `Split.Tile`, `Tabs.Tile`, `STabs.Tile`), along with namespace-local `InsertData`, `Options`, `Context`, and related helpers.
- Generic types no longer provide defaults; pass explicit type arguments where required. Tile hooks and DnD helpers use narrow context types or infer concrete tile types from the context and options.
- `TilerContext` infers its tile union from registered definitions, so methods such as `getTileById`, `getTileParent`, and `insertIntoTile` use concrete tile types. Context options are read lazily, allowing `ctx` to be created before `dnd` through a lazy getter.
- `createTileTypeGuard` now takes a tile module, inferring its concrete tile type from `create` while checking its exported `TILE_TYPE` discriminator.
- Built-in tile modules export `TILE_TYPE`, and examples, documentation, and type tests were updated.
