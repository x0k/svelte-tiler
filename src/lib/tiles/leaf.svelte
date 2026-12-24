<script lang="ts" module>
  import { createContext, type Snippet } from 'svelte';

  import type { Tile, TileProps, Tiles } from '#lib/model.js';
  import type { Registry } from '#lib/shared/registry.js';

  declare module '../model.js' {
    interface TileRegistry {
      leaf: {
        name: string;
      };
    }
  }

  export function create<N extends string>(
    name: N,
    id?: string
  ): Tiles['leaf'] {
    return {
      id: id ?? crypto.randomUUID(),
      type: 'leaf',
      name,
      children: [],
    };
  }

  type LeafContext<N extends string = string> = Registry<
    N,
    Snippet<[Tiles['leaf'], number, Tile | undefined]> | undefined
  >;

  const [getContext, setContext] = createContext<LeafContext>();

  export { setContext };

  export function setup<N extends string>(leafs: LeafContext<N>) {
    setContext(leafs);
    return create<N>;
  }

  export function onRemoveChild() {}

  export function onClear() {}

  export function onInsert() {}
</script>

<script lang="ts">
  const leafCtx = getContext();

  let { tile = $bindable(), index, parent }: TileProps<'leaf'> = $props();
</script>

{@render leafCtx.get(tile.name)?.(tile, index, parent)}
