<script lang="ts" module>
  import { createContext, type Snippet } from 'svelte';

  import type { TilerContext } from '#lib/context.js';
  import {
    insertWithDeduplication,
    type Tile,
    type TileInsertData,
    type TileProps,
    type Tiles,
  } from '#lib/model.js';
  import type { Registry } from '#lib/shared/registry.js';

  declare module '../model.js' {
    interface TileRegistry {
      stabs: {
        titles: string[];
        selectedTab: number;
        bar: string;
        content?: string;
      };
    }
    interface TileInsertRequirements {
      stabs: 'titles';
    }
  }

  export interface STabsOptions<B extends string, C extends string> {
    tabs: [string, Tile][];
    /** @default 0 */
    selectedTab?: number;
    bar: B;
    content?: C;
  }

  export function create<B extends string, C extends string>(
    options: STabsOptions<B, C>
  ): Tiles['stabs'] {
    const children: Tile[] = [];
    const titles: string[] = [];
    for (const tab of options.tabs) {
      titles.push(tab[0]);
      children.push(tab[1]);
    }
    return {
      id: crypto.randomUUID(),
      type: 'stabs',
      titles,
      children,
      bar: options.bar,
      content: options.content,
      selectedTab: options.selectedTab ?? 0,
    };
  }

  type ContentSnippet = Snippet<
    [Snippet<[]>, Tiles['stabs'], Tile | undefined]
  >;

  interface STabsContext<B extends string = string, C extends string = string> {
    bars: Registry<B, Snippet<[Tiles['stabs'], Tile | undefined]> | undefined>;
    content?: Registry<C, ContentSnippet | undefined>;
  }

  const [getContext, setContext] = createContext<STabsContext>();

  export { setContext };

  export function setup<B extends string, C extends string>(
    ctx: STabsContext<B, C>
  ) {
    setContext(ctx);
    return create<B, C>;
  }

  export function onRemoveChild(
    ctx: TilerContext,
    tile: Tiles['stabs'],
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

  export function onClear(_ctx: TilerContext, tile: Tiles['stabs']) {
    if (tile.children.length > 0) {
      tile.selectedTab = -1;
      tile.children.length = 0;
      tile.titles.length = 0;
    }
  }

  export function onInsert(
    _ctx: TilerContext,
    tile: Tiles['stabs'],
    i: number,
    data: TileInsertData<'stabs'>
  ) {
    tile.selectedTab = insertWithDeduplication<'stabs'>(tile, i, {
      titles: data.titles,
      children: data.children,
    });
  }
</script>

<script lang="ts">
  let { tile, child, parent }: TileProps<'stabs'> = $props();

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
