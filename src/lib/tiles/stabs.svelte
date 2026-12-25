<script lang="ts" module>
  import { createContext, type Snippet } from 'svelte';

  import type { TileDefinitions, TilerContext } from '#lib/context.js';
  import type { TileDnd } from '#lib/dnd/index.js';
  import {
    insertWithDeduplication,
    type Tile as BaseTile,
    type TileBase,
    type TileInsertData,
    type TileProps,
  } from '#lib/model.js';
  import type { Registry } from '#lib/shared/registry.js';

  export const TILE_TYPE = 'stabs' as const;

  export interface Tile extends TileBase<typeof TILE_TYPE, 'titles'> {
    titles: string[];
    selectedTab: number;
    bar: string;
    content?: string;
  }

  export type InsertData = TileInsertData<Tile>;

  export interface Options<B extends string, C extends string> {
    tabs: [string, BaseTile][];
    /** @default 0 */
    selectedTab?: number;
    bar: B;
    content?: C;
  }

  export function create<B extends string, C extends string>(
    options: Options<B, C>
  ): Tile {
    const children: BaseTile[] = [];
    const titles: string[] = [];
    for (const tab of options.tabs) {
      titles.push(tab[0]);
      children.push(tab[1]);
    }
    return {
      id: crypto.randomUUID(),
      type: TILE_TYPE,
      titles,
      children,
      bar: options.bar,
      content: options.content,
      selectedTab: options.selectedTab ?? 0,
    };
  }

  type ContentSnippet = Snippet<[Snippet<[]>, Tile, BaseTile | undefined]>;

  interface Context<B extends string, C extends string> {
    bars: Registry<B, Snippet<[Tile, BaseTile | undefined]> | undefined>;
    content?: Registry<C, ContentSnippet | undefined>;
  }

  const [getContext, setContext] = createContext<Context<string, string>>();

  export { setContext };

  export function setup<B extends string, C extends string>(
    ctx: Context<B, C>
  ) {
    setContext(ctx);
    return create<B, C>;
  }

  export function onRemoveChild(
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile,
    i: number
  ) {
    const updateSelection = tile.selectedTab >= i;
    tile.children.splice(i, 1);
    tile.titles.splice(i, 1);
    if (tile.children.length === 0) {
      tile.selectedTab = -1;
      ctx.remove(tile);
      return;
    }
    if (updateSelection) {
      tile.selectedTab = Math.max(0, tile.selectedTab - 1);
    }
  }

  export function onClear(
    _ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile
  ) {
    if (tile.children.length > 0) {
      tile.selectedTab = -1;
      tile.children.length = 0;
      tile.titles.length = 0;
    }
  }

  export function onInsert(
    _ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile,
    i: number,
    data: InsertData
  ) {
    tile.selectedTab = insertWithDeduplication(tile, i, {
      titles: data.titles,
      children: data.children,
    });
  }
</script>

<script lang="ts">
  let { tile, child, parent }: TileProps<Tile> = $props();

  const tabsCtx = getContext();

  const bar = $derived(tabsCtx.bars.get(tile.bar));
  const content = $derived(
    (tile.content !== undefined && tabsCtx.content?.get(tile.content)) ||
      undefined
  );
</script>

{#snippet selectedContent()}
  {#if tile.children[tile.selectedTab]}
    {@render child(tile.children[tile.selectedTab])}
  {/if}
{/snippet}

<div data-stabs>
  {@render bar?.(tile, parent)}
  {#if content}
    {@render content(selectedContent, tile, parent)}
  {:else if tile.children[tile.selectedTab]}
    {@render child(tile.children[tile.selectedTab])}
  {/if}
</div>
