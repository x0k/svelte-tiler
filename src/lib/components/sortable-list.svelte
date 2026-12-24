<script lang="ts" generics="T extends TileType, Item extends Tiles[T] & Tile">
  import type { Dnd } from '@x0k/svelte-dnd';
  import type { LayoutPlatform, SortableList } from '@x0k/svelte-dnd/sortable';
  import { onDestroy, type Snippet } from 'svelte';

  import { getTilerContext, type TilerContext } from '../context.js';
  import {
    createTileSortable,
    type CreateTileSortableOptions,
    type TilePlatform,
  } from '../dnd/index.js';
  import type { Tile, TileType, Tiles } from '../model.js';

  type Props = CreateTileSortableOptions<T, Item> & {
    /** Receives the sortable preset created for this list. */
    children: Snippet<[SortableList<Item, '', Tile, TilePlatform>]>;
  };

  let props: Props = $props();

  const ctx = getTilerContext() as TilerContext<
    Dnd<Tile, LayoutPlatform<TilePlatform>>
  >;
  // svelte-ignore state_referenced_locally
  const sortable = createTileSortable<T, Item, TilePlatform>(ctx, props);

  onDestroy(() => sortable[Symbol.dispose]());
</script>

{@render props.children(sortable)}
