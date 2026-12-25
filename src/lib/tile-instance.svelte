<script lang="ts">
  import { untrack } from 'svelte';

  import { getTilerContext } from './context.svelte.js';
  import type { Tile } from './model.js';
  import TileRenderer from './tile-renderer.svelte';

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

  const ctx = getTilerContext();

  // This component instance is keyed by tile identity in TileRenderer, so it
  // owns one tile for its entire lifetime. Keep the initial tile reference
  // stable: when the tile is replaced, the outgoing instance must not react to
  // the incoming tile's props while Svelte tears it down.
  const currentTile = untrack(() => tile);
  const TileComponent = untrack(() => ctx.getTileComponent(currentTile));

  function replaceRootTile(replacement: Tile) {
    if (!replaceRoot) {
      throw new Error(
        `Tile "${currentTile.id}" has no root replacement handler`
      );
    }
    replaceRoot(replacement);
  }

  $effect(() =>
    ctx.registerTile(currentTile, parent ?? replaceRootTile, depth)
  );
</script>

{#snippet child(childTile: Tile)}
  <TileRenderer tile={childTile} parent={currentTile} depth={depth + 1} />
{/snippet}

<!--
  Tile components mutate their tile node (for example split weights or the
  selected tab). An internal function binding marks that mutation as shared
  with the tree owner without making `tile` a reassignable prop; any explicit
  reassignment is routed through the context as a tile replacement.
-->
<TileComponent
  bind:tile={
    () => currentTile, (replacement) => ctx.replace(currentTile, replacement)
  }
  {parent}
  {child}
/>
