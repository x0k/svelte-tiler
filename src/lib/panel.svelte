<script lang="ts">
  import type { Tile } from './model.js';
  import TileRenderer from './tile-renderer.svelte';

  let { layout = $bindable() }: { layout: Tile | undefined } = $props();
</script>

{#if layout}
  <TileRenderer
    tile={layout}
    depth={0}
    replaceRoot={(tile) => (layout = tile)}
  />
{/if}
