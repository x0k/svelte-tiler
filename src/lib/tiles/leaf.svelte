<script lang="ts" module>
  import { createContext, type Snippet } from 'svelte';

  import type { TileDefinition } from '#lib/context.svelte.js';
  import type {
    Tile as BaseTile,
    TileBase,
    TileInsertData,
    TileProps,
  } from '#lib/model.js';
  import type { Registry } from '#lib/shared/registry.js';

  export const TILE_TYPE = 'leaf' as const;

  export interface Tile extends TileBase<typeof TILE_TYPE, never> {
    name: string;
  }

  export type InsertData = TileInsertData<Tile>;

  export function create<N extends string>(name: N): Tile {
    return {
      id: crypto.randomUUID(),
      type: TILE_TYPE,
      name,
      children: [],
    };
  }

  export type Context<N extends string> = Registry<
    N,
    Snippet<[Tile, BaseTile | undefined]> | undefined
  >;

  const [getContext, setContext] = createContext<Context<string>>();

  export { setContext };

  export function setup<N extends string>(leafs: Context<N>) {
    setContext(leafs);
    return create<N>;
  }

  export const onRemoveChild: TileDefinition<Tile>['onRemoveChild'] = () => {};

  export const onClear: TileDefinition<Tile>['onClear'] = () => {};

  export const onInsert: TileDefinition<Tile>['onInsert'] = () => {};
</script>

<script lang="ts">
  const leafCtx = getContext();

  let { tile, parent }: TileProps<Tile> = $props();
</script>

{@render leafCtx.get(tile.name)?.(tile, parent)}
