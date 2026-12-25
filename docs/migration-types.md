# Migrating public tile types

Tile types are owned by their tile modules instead of a global registry, definitions are passed as a list of tile modules, generic types require explicit type arguments, and context/DnD helpers infer concrete tile types from the definitions and options you pass.

## Tile types and custom tile registration

`TileRegistry`, `TileInsertRequirements`, and `Tiles` were removed. Import the concrete tile type from its module instead of indexing `Tiles`.

Before:

```ts
import type { Tiles } from 'svelte-tiler';

declare module 'svelte-tiler' {
  interface TileRegistry {
    myTile: {
      titles: string[];
    };
  }
  interface TileInsertRequirements {
    myTile: 'titles';
  }
}

type MyTile = Tiles['myTile'];
type STabsTile = Tiles['stabs'];
```

After:

```ts
import * as STabs from 'svelte-tiler/tiles/stabs.svelte';

import * as MyTileModule from './my-tile.svelte';

type MyTile = MyTileModule.MyTile;
type STabsTile = STabs.Tile;
```

Define custom tiles by exporting a concrete interface extending `TileBase` and a named `TILE_TYPE` constant:

```ts
export const TILE_TYPE = 'myTile' as const;

export interface MyTile extends TileBase<typeof TILE_TYPE, 'titles'> {
  titles: string[];
}

export type InsertData = TileInsertData<MyTile>;

export function create(titles: string[], children: Tile[]): MyTile {
  return {
    id: crypto.randomUUID(),
    type: TILE_TYPE,
    titles,
    children,
  };
}
```

`TILE_TYPE`, the component `default` export, and the lifecycle hooks satisfy `TileDefinition<MyTile>`. `TILE_TYPE` is required because the context uses it to find each definition at runtime.

Built-in tile modules expose namespace-local names: `Leaf.Tile`, `Split.Tile`, and `STabs.Tile` (prefer `STabs` over the legacy `Tabs` tile for new layouts), together with `InsertData` and module-specific types where applicable (for example `Leaf.Context`, `Split.Context`, `Split.Options`, `Split.TileOptions`, `STabs.Options`, and `Tabs.Options`).

## Generics require explicit arguments

Generic types no longer provide defaults. Pass concrete tile types instead of registry keys:

- `TileProps<'stabs'>` -> `TileProps<STabs.Tile>`
- `TileComponent<'stabs'>` -> `TileComponent<STabs.Tile>`
- `TileInsertData<'stabs'>` -> `TileInsertData<STabs.Tile>`
- `TileBase<'stabs'>` -> `TileBase<'stabs', 'titles'>` (type and insert keys are both required)
- `TilerContext` -> `TilerContext<Definitions, DndType>`
- `TilerContextOptions` -> `TilerContextOptions<Definitions, DndType>`
- `createDropOverlay<Accepted, Action>` -> both arguments are required; omitting `resolve` is valid only when `Action` is exactly `DropParts` (the `DropOverlay` component defaults `Action` to `DropParts`)
- `TileType` is now `Tile['type']` (`string`) instead of a global registry-key union; use `TileTypes<Definitions>` for the union from a definitions list

`getTilerContext()` returns the broad context and takes no type arguments; `setTilerContext(ctx)` installs a concrete context:

```ts
const ctx = getTilerContext();
setTilerContext(concreteCtx);
```

## Context definitions and tile hooks

`TileDefinitions` is `readonly TileDefinition<any>[]`. Definitions are passed as a list; each entry's `TILE_TYPE` is used at runtime instead of record keys:

```ts
import * as Leaf from 'svelte-tiler/tiles/leaf.svelte';
import * as STabs from 'svelte-tiler/tiles/stabs.svelte';

const definitions = [Leaf, STabs];
const ctx = new TilerContext({ dnd, definitions });

ctx.getTileById(id); // Leaf.Tile | STabs.Tile | undefined
ctx.insertIntoTile(id, 'stabs', 0, { children: [], titles: ['Tab'] });
```

Literal lists preserve the concrete tile union; annotating `const definitions: TileDefinitions` widens the entries.

Use `createTileTargetResolver(ctx)` instead of `resolveTarget` from `@x0k/svelte-dnd` when tile drop targets can nest or overlap across tiles: it ranks eligible tile droppables by owner tile depth so the innermost tile wins, while `resolveTarget` ignores tile depth. Because the resolver needs the context, create `ctx` first with a lazy `dnd` getter and give the getter a return type to break circular inference:

```ts
const definitions = [Leaf, STabs];
const ctx = new TilerContext({
  get dnd(): TileDnd {
    return dnd;
  },
  definitions,
});
const dnd = createDnd({
  platform,
  resolveTarget: createTileTargetResolver(ctx),
  itemType: itemType<Tile>(),
  plugins: [pointerSensor()],
});
```

Lifecycle hooks receive the broad `TilerContext<TileDefinitions, TileDnd>`. Use `TileUnion<typeof definitions>` for the union of concrete tile types, `TileTypes<typeof definitions>` for their `type` discriminators, `TileOfType<typeof definitions, 'stabs'>` for one member, or `TileOfDefinition<typeof STabs>` for one module. The broad `Tile` type remains for structural APIs where the concrete union is unknown.

## Type guards and DnD helpers

`createTileTypeGuard` now infers the concrete tile from a tile module and checks its exported `TILE_TYPE`:

Before:

```ts
import { createTileTypeGuard } from 'svelte-tiler';

const isStabs = createTileTypeGuard('stabs');
```

After:

```ts
import { createTileTypeGuard } from 'svelte-tiler';
import * as STabs from 'svelte-tiler/tiles/stabs.svelte';

const isStabs = createTileTypeGuard(STabs);
```

DnD helpers accept concrete contexts and narrow capabilities (`TileDraggableContext`, `TileDroppableContext`, `TileDropOverlayContext`, `TileSortableContext`); explicit generic arguments remain supported where inference needs help. `createTileSortable` and the `SortableList` component require a sortable context whose `dnd` type is `TileSortableDnd` (a platform with `layoutRectOf`); `SortableList` now takes that context through its `ctx` prop. Tile hooks and DnD helpers no longer depend on a global `TileRegistry`.
