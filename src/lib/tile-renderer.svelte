<script lang="ts">
  import type { Tile } from './model.js';
  import TileInstance from './tile-instance.svelte';

  let {
    tile,
    parent,
    depth,
    replaceRoot,
  }: {
    tile: Tile;
    parent?: Tile;
    depth: number;
    replaceRoot?: (tile: Tile) => void;
  } = $props();
</script>

{#key tile}
  <TileInstance {tile} {parent} {depth} {replaceRoot} />
{/key}
