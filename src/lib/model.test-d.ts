import { expectTypeOf, test } from 'vitest';

import {
  createTileTypeGuard,
  type Tile,
  type TileBase,
  type TileComponent,
  type TileInsertData,
  type TileProps,
} from './index.js';
import * as Leaf from './tiles/leaf.svelte';
import * as Split from './tiles/split.svelte';
import * as STabs from './tiles/stabs.svelte';
import * as Tabs from './tiles/tabs.svelte';

test('TileInsertData requires children and declared insert keys', () => {
  expectTypeOf<{ children: Tile[] }>().toExtend<TileInsertData<Leaf.Tile>>();
  expectTypeOf<{ children: Tile[] }>().toExtend<TileInsertData<Split.Tile>>();
  expectTypeOf<{ children: Tile[]; titles: string[] }>().toExtend<
    TileInsertData<Tabs.Tile>
  >();
  expectTypeOf<{ children: Tile[] }>().not.toExtend<
    TileInsertData<Tabs.Tile>
  >();
  expectTypeOf<{ children: Tile[] }>().not.toExtend<
    TileInsertData<STabs.Tile>
  >();
  expectTypeOf<TileInsertData<Tabs.Tile>['titles']>().toEqualTypeOf<string[]>();
});

test('TileInsertData distributes over tile unions', () => {
  type Data = TileInsertData<Leaf.Tile | STabs.Tile>;
  expectTypeOf<Data>().toEqualTypeOf<
    TileInsertData<Leaf.Tile> | TileInsertData<STabs.Tile>
  >();
  expectTypeOf<{ children: Tile[]; titles: string[] }>().toExtend<Data>();
  expectTypeOf<{ children: Tile[] }>().toExtend<Data>();
});

test('tile modules expose namespace-local type names', () => {
  expectTypeOf<Leaf.InsertData>().toEqualTypeOf<TileInsertData<Leaf.Tile>>();
  expectTypeOf<Split.InsertData>().toEqualTypeOf<TileInsertData<Split.Tile>>();
  expectTypeOf<Tabs.InsertData>().toEqualTypeOf<TileInsertData<Tabs.Tile>>();
  expectTypeOf<STabs.InsertData>().toEqualTypeOf<TileInsertData<STabs.Tile>>();
});

declare const tile: Tile;

test('createTileTypeGuard infers concrete tiles from modules', () => {
  const isLeaf = createTileTypeGuard(Leaf);
  if (isLeaf(tile)) {
    expectTypeOf(tile).toEqualTypeOf<Leaf.Tile>();
  }

  const isTabs = createTileTypeGuard(Tabs);
  if (isTabs(tile)) {
    expectTypeOf(tile).toEqualTypeOf<Tabs.Tile>();
  }

  const isNumbered = createTileTypeGuard({
    TILE_TYPE: 'numbered' as const,
    create: (): { type: 'numbered'; n: number } => ({
      type: 'numbered',
      n: 0,
    }),
  });
  if (isNumbered(tile)) {
    expectTypeOf(tile.type).toEqualTypeOf<'numbered'>();
    expectTypeOf(tile.n).toEqualTypeOf<number>();
  }

  // @ts-expect-error discriminator must match the module's tile type
  createTileTypeGuard({ ...Leaf, TILE_TYPE: 'tabs' });
});

test('generic types require explicit type arguments', () => {
  // @ts-expect-error TileBase requires Type and InsertKeys
  type _TileBase = TileBase;
  // @ts-expect-error TileProps requires a tile type
  type _TileProps = TileProps;
  // @ts-expect-error TileComponent requires a tile type
  type _TileComponent = TileComponent;
  expectTypeOf<Tile>().toExtend<Tile>();
});
