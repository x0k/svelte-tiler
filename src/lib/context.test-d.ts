import { expectTypeOf, test } from 'vitest';

import {
  createDropOverlay,
  createTileDraggable,
  createTileDroppable,
  getTilerContext,
  TilerContext,
  type DropParts,
  type Tile,
  type TileComponent,
  type TileDefinition,
  type TileDefinitions,
  type TileDnd,
  type TilerContextOptions,
} from './index.js';
import * as Leaf from './tiles/leaf.svelte';
import * as Split from './tiles/split.svelte';
import * as STabs from './tiles/stabs.svelte';
import * as Tabs from './tiles/tabs.svelte';

declare const dnd: TileDnd;

test('generic types require explicit type arguments', () => {
  // @ts-expect-error TileDefinition requires a tile type
  type _TileDefinition = TileDefinition;
  // @ts-expect-error TilerContext requires Definitions and DndType
  type _TilerContext = TilerContext;
  // @ts-expect-error TilerContextOptions requires Definitions and DndType
  type _TilerContextOptions = TilerContextOptions;
  expectTypeOf(getTilerContext).toBeFunction();
  // @ts-expect-error getTilerContext takes no type arguments
  getTilerContext<TileDefinitions, TileDnd>();
  const ctx = getTilerContext();
  expectTypeOf(ctx).toEqualTypeOf<TilerContext<TileDefinitions, TileDnd>>();
});

test('tile definition hooks receive the broad context and concrete tile', () => {
  const definitions = [
    Leaf,
    {
      ...Split,
      onRemoveChild(ctx, tile, index) {
        expectTypeOf(ctx).toEqualTypeOf<
          TilerContext<TileDefinitions, TileDnd>
        >();
        expectTypeOf(tile).toEqualTypeOf<Split.Tile>();
        expectTypeOf(index).toEqualTypeOf<number>();
        Split.onRemoveChild(ctx, tile, index);
      },
    } satisfies TileDefinition<Split.Tile>,
    {
      ...Tabs,
      onInsert(ctx, tile, index, data) {
        expectTypeOf(ctx).toEqualTypeOf<
          TilerContext<TileDefinitions, TileDnd>
        >();
        expectTypeOf(tile).toEqualTypeOf<Tabs.Tile>();
        expectTypeOf(data).toEqualTypeOf<Tabs.InsertData>();
        Tabs.onInsert(ctx, tile, index, data);
      },
    } satisfies TileDefinition<Tabs.Tile>,
    STabs,
  ];

  const ctx = new TilerContext({ dnd, definitions });
  expectTypeOf(ctx.getTileById('')).toEqualTypeOf<
    Leaf.Tile | Split.Tile | Tabs.Tile | STabs.Tile | undefined
  >();
  expectTypeOf(ctx.getTileComponent).returns.toEqualTypeOf<
    TileComponent<Tile>
  >();
  expectTypeOf(ctx.getTileParent(Split.create({ children: [] }))).toEqualTypeOf<
    Leaf.Tile | Split.Tile | Tabs.Tile | STabs.Tile | undefined
  >();
  expectTypeOf(ctx.insertIntoTile)
    .parameter(1)
    .toEqualTypeOf<'leaf' | 'split' | 'stabs' | 'tabs'>();
  ctx.insertIntoTile('', 'tabs', 0, {
    children: [],
    titles: ['Tab'],
  });
  // @ts-expect-error unregistered tile type
  ctx.insertIntoTile('', 'missing', 0, { children: [] });
});

test('dnd helpers accept a concrete tiler context', () => {
  const definitions = [Leaf, Tabs];
  const ctx = new TilerContext({ dnd, definitions });
  expectTypeOf(ctx.getTileById('')).toEqualTypeOf<
    Leaf.Tile | Tabs.Tile | undefined
  >();
  const isTabs = (data: Tile): data is Tabs.Tile => data.type === 'tabs';

  createTileDraggable(ctx, {
    id: 'drag',
    data: () => Leaf.create('file'),
    parentTileId: 'parent',
    childId: 'child',
  });
  createTileDroppable<Tabs.Tile>(ctx, {
    id: 'drop',
    getOwnerTileId: () => 'owner',
  });
  createDropOverlay<Tabs.Tile, DropParts>(ctx, {
    tile: Tabs.create({ tabs: [] }),
    accepts: isTabs,
    onDrop: () => {},
  });
});

test('createDropOverlay requires resolve for custom actions', () => {
  const ctx = new TilerContext({
    dnd,
    definitions: [Leaf, Tabs],
  });
  const isTabs = (data: Tile): data is Tabs.Tile => data.type === 'tabs';
  const tile = Tabs.create({ tabs: [] });

  // @ts-expect-error custom actions require a resolver
  createDropOverlay<Tabs.Tile, string>(ctx, {
    tile,
    accepts: isTabs,
    onDrop: () => {},
  });
  createDropOverlay<Tabs.Tile, string>(ctx, {
    tile,
    accepts: isTabs,
    resolve: () => 'custom',
    onDrop: () => {},
  });
});
