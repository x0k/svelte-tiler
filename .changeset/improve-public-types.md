---
'svelte-tiler': minor
---

[BREAKING] Improve public tile types and inference.

Tile types are now owned by their tile modules instead of a global registry, generic types require explicit type arguments, and context/DnD helpers infer concrete tile types from the definitions and options you pass.

### Migration guide

#### Tile types and custom tile registration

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
type TabsTile = Tiles['tabs'];
```

After:

```ts
import * as Tabs from 'svelte-tiler/tiles/tabs.svelte';

import * as MyTileModule from './my-tile.svelte';

type MyTile = MyTileModule.MyTile;
type TabsTile = Tabs.Tile;
```

Define custom tiles by exporting a concrete interface extending `TileBase` and a named `TILE_TYPE` constant (used by `createTileTypeGuard`):

```ts
export const TILE_TYPE = 'myTile' as const;

export interface MyTile extends TileBase<typeof TILE_TYPE, 'titles'> {
  titles: string[];
}

export type InsertData = TileInsertData<MyTile>;

export function create(titles: string[], children: BaseTile[]): MyTile {
  return {
    id: crypto.randomUUID(),
    type: TILE_TYPE,
    titles,
    children,
  };
}
```

Built-in tile modules expose namespace-local names: `Leaf.Tile`, `Split.Tile`, `Tabs.Tile`, `STabs.Tile`, along with `InsertData`, `Context`, and `Options` (for example `Split.Options`, `Split.TileOptions`, `Tabs.Options`, `STabs.Options`).

#### Generics require explicit arguments

Generic types no longer provide defaults. Pass concrete tile types instead of registry keys:

- `TileProps<'tabs'>` -> `TileProps<Tabs.Tile>`
- `TileComponent<'tabs'>` -> `TileComponent<Tabs.Tile>`
- `TileInsertData<'tabs'>` -> `TileInsertData<Tabs.Tile>`
- `TileBase<'tabs'>` -> `TileBase<'tabs', 'titles'>` (type and insert keys are both required)
- `TilerContext` -> `TilerContext<Definitions, DndType>`
- `TilerContextOptions` -> `TilerContextOptions<Definitions, DndType>`
- `createDropOverlay<Accepted, Action>` -> both arguments are required; pass `DropParts` for `Action` when not using a custom resolver

`getTilerContext` and `setTilerContext` are explicit functions (no longer a Svelte context pair):

```ts
const ctx = getTilerContext<TileDefinitions, TileDnd>();
```

#### Context definitions and tile hooks

`TilerContext` now infers its tile union from the definitions map passed to the constructor:

```ts
const definitions = {
  leaf: Leaf,
  tabs: Tabs,
} satisfies TileDefinitions;

const ctx = new TilerContext({ dnd, definitions });

ctx.getTileById(id); // Leaf.Tile | Tabs.Tile | undefined
ctx.insertIntoTile(id, 'tabs', 0, { children: [], titles: ['Tab'] });
```

Keep literal definition keys with `satisfies TileDefinitions` (or let `new TilerContext({ dnd, definitions })` infer them); annotating `definitions: TileDefinitions` widens the types.

Lifecycle hooks receive the app-independent broad context `TilerContext<TileDefinitions, TileDnd>`. When `ctx` and `dnd` reference each other through a lazy `dnd` getter, annotate `ctx` to break circular inference:

```ts
const ctx: TilerContext<typeof definitions, TileDnd> = new TilerContext({
  get dnd() {
    return dnd;
  },
  definitions,
});
const dnd = createDnd({ resolveTarget: createTileTargetResolver(ctx), ... });
```

Use `TileUnion<typeof definitions>` for the union of concrete tile types and `TileOfDefinition<(typeof definitions)['tabs']>` for a single entry. The broad `Tile` type remains for structural APIs where the concrete union is unknown.

#### Type guards and DnD helpers

`createTileTypeGuard` now infers the concrete tile from a tile module and checks its exported `TILE_TYPE`:

Before:

```ts
import { createTileTypeGuard } from 'svelte-tiler';

const isTabs = createTileTypeGuard('tabs');
```

After:

```ts
import { createTileTypeGuard } from 'svelte-tiler';
import * as Tabs from 'svelte-tiler/tiles/tabs.svelte';

const isTabs = createTileTypeGuard(Tabs);
```

DnD helpers accept concrete contexts and narrow capabilities (`TileDraggableContext`, `TileDroppableContext`, `TileDropOverlayContext`, `TileSortableContext`); explicit generic arguments remain supported where inference needs help. Tile hooks and DnD helpers no longer depend on a global `TileRegistry`.
