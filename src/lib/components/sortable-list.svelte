<script lang="ts" generics="T extends Tile, Item extends T & TileInsertData<T>">
  import type { SortableList } from '@x0k/svelte-dnd/sortable';
  import { onDestroy, type Snippet } from 'svelte';

  import { getTilerContext, type TileDefinitions } from '../context.js';
  import {
    createTileSortable,
    type CreateTileSortableOptions,
    type TilePlatform,
    type TileSortableDnd,
  } from '../dnd/index.js';
  import type { Tile, TileInsertData } from '../model.js';

  type Props = CreateTileSortableOptions<T, Item> & {
    /** Receives the sortable preset created for this list. */
    children: Snippet<[SortableList<Item, '', Tile, TilePlatform>]>;
  };

  let props: Props = $props();

  const ctx = getTilerContext<TileDefinitions, TileSortableDnd>();
  // svelte-ignore state_referenced_locally
  const sortable = createTileSortable(ctx, props);

  onDestroy(() => sortable[Symbol.dispose]());
</script>

{@render props.children(sortable)}
