<script lang="ts" module>
  import type {
    Tile as BaseTile,
    TileBase,
    TileDefinition,
    TileDefinitions,
    TileDnd,
    TileInsertData,
    TileProps,
    TilerContext,
  } from '#lib/index.js';

  import { createEmptyFcTabs } from '../fc-tabs.ts';

  export const TILE_TYPE = 'layer' as const;

  export interface Tile extends TileBase<typeof TILE_TYPE, never> {
    children: BaseTile[];
  }

  export type InsertData = TileInsertData<Tile>;

  export function create(
    options: { id?: string; children?: BaseTile[] } = {}
  ): Tile {
    return {
      id: options.id ?? crypto.randomUUID(),
      type: TILE_TYPE,
      children: options.children ?? [],
    };
  }

  export function onInsert(
    _ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile,
    index: number,
    data: InsertData
  ) {
    tile.children.splice(index, 0, ...data.children);
  }

  export function onRemoveChild(
    _ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile,
    index: number
  ) {
    const removed = tile.children.splice(index, 1)[0];
    if (index === 0 && removed) {
      tile.children.unshift(createEmptyFcTabs());
    }
  }

  export const onClear: TileDefinition<Tile>['onClear'] = () => {};
</script>

<script lang="ts">
  import { getFloatingLayoutContext } from './floating-context.ts';

  let { tile, child }: TileProps<Tile> = $props();

  const layout = getFloatingLayoutContext();
  const workspace = $derived(tile.children[0]);
  const windows = $derived(tile.children.slice(1));
</script>

<div class="fc-workspace" {@attach (el) => layout.attachWorkspace(el)}>
  {#if workspace}
    {@render child(workspace)}
  {/if}

  <div class="fc-floating-layer" aria-label="Floating panels">
    {#each windows as win (win.id)}
      {@render child(win)}
    {/each}
  </div>
</div>
