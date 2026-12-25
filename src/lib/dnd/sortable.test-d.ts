import { expectTypeOf, test } from 'vitest';

import type { TileDefinitions, TilerContext } from '../context.svelte.js';
import type { Tile } from '../model.js';
import * as Leaf from '../tiles/leaf.svelte';
import * as Tabs from '../tiles/tabs.svelte';
import {
  createTileSortable,
  type CreateTileSortableOptions,
  type TileDnd,
  type TileSortableContext,
  type TileSortableDnd,
} from './index.js';

declare const leafTile: Leaf.Tile;
declare const tabsTile: Tabs.Tile;
declare const leafItems: Leaf.Tile[];
declare const tabsItems: Tabs.Tile[];
declare const isLeaf: (data: Tile) => data is Leaf.Tile;
declare const isTabs: (data: Tile) => data is Tabs.Tile;
declare const broadCtx: TilerContext<TileDefinitions, TileSortableDnd>;
declare const concreteCtx: TilerContext<
  readonly [typeof Leaf, typeof Tabs],
  TileSortableDnd
>;
declare const nonSortableCtx: TilerContext<TileDefinitions, TileDnd>;

test('createTileSortable guards items without intersecting insert data', () => {
  const options: CreateTileSortableOptions<Tabs.Tile, Tabs.Tile> = {
    tile: tabsTile,
    items: tabsItems,
    accepts: isTabs,
    behavior: () => {},
  };
  expectTypeOf(options.accepts).toEqualTypeOf<
    (data: Tile) => data is Tabs.Tile
  >();
  expectTypeOf(broadCtx).toMatchTypeOf<TileSortableContext>();

  createTileSortable(broadCtx, {
    tile: leafTile,
    items: leafItems,
    accepts: isLeaf,
    behavior(event) {
      expectTypeOf(event.source.item).toEqualTypeOf<Leaf.Tile>();
    },
  });
  createTileSortable(concreteCtx, {
    tile: tabsTile,
    items: tabsItems,
    accepts: isTabs,
    behavior(event) {
      expectTypeOf(event.source.item).toEqualTypeOf<Tabs.Tile>();
    },
  });
  createTileSortable(broadCtx, {
    tile: tabsTile,
    items: tabsItems,
    // @ts-expect-error Leaf guard does not narrow to Tabs items
    accepts: isLeaf,
    behavior: () => {},
  });
  // @ts-expect-error dnd platform lacks layoutRectOf
  createTileSortable(nonSortableCtx, {
    tile: leafTile,
    items: leafItems,
    accepts: isLeaf,
    behavior: () => {},
  });
});
