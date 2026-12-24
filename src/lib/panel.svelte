<script lang="ts">
  import type { Tile } from './model.js';
  import Render from './render.svelte';

  let { layout = $bindable() }: { layout: Tile | undefined } = $props();
</script>

{#if layout}
  <Render
    bind:tile={layout}
    bind:parent={() => undefined, (t) => (layout = t)}
    index={0}
    depth={0}
  />
{/if}
