<script lang="ts">
  import { getTilerContext } from './context.js';
  import type { Tile } from './model.js';
  import Self from './render.svelte';

  let {
    tile = $bindable(),
    parent = $bindable(),
    index,
    depth,
  }: {
    tile: Tile;
    parent: Tile | undefined;
    index: number;
    depth: number;
  } = $props();

  const ctx = getTilerContext();

  $effect(() => ctx.registerTile(tile, parent ?? ((t) => (parent = t)), depth));

  const TileComponent = $derived(ctx.getTileComponent(tile));
</script>

{#snippet child(index: number)}
  <Self
    parent={tile}
    bind:tile={tile.children[index]}
    {index}
    depth={depth + 1}
  />
{/snippet}

<TileComponent {parent} bind:tile={tile as never} {index} {child} />
