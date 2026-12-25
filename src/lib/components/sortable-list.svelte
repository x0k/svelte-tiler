<script lang="ts" generics="T extends Tile, Item extends T & TileInsertData<T>">
  import type { SortableList } from '@x0k/svelte-dnd/sortable';
  import { onDestroy, type Snippet } from 'svelte';

  import {
    createTileSortable,
    type CreateTileSortableOptions,
    type TilePlatform,
    type TileSortableContext,
  } from '../dnd/index.js';
  import type { Tile, TileInsertData } from '../model.js';

  type Props = CreateTileSortableOptions<T, Item> & {
    /** Context whose `dnd` type provides `layoutRectOf`. */
    ctx: TileSortableContext;
    /** Receives the sortable preset created for this list. */
    children: Snippet<[SortableList<Item, '', Tile, TilePlatform>]>;
  };

  let props: Props = $props();

  // svelte-ignore state_referenced_locally
  const sortable = createTileSortable(props.ctx, props);

  onDestroy(() => sortable[Symbol.dispose]());
</script>

{@render props.children(sortable)}
