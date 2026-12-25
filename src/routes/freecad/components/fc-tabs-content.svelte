<script lang="ts">
  import { drop, isOver } from '@x0k/svelte-dnd';
  import type { Snippet } from 'svelte';

  import DropOverlay from '#lib/components/drop-overlay.svelte';
  import { createTileTypeGuard, type Tile } from '#lib/index.js';
  import * as STabs from '#lib/tiles/stabs.svelte';

  import { canTabifyTabs } from '../workspace-layout.ts';
  import type { FreecadWorkspace } from '../workspace.svelte.ts';
  import FcIcon from './fc-icon.svelte';

  let {
    tile,
    parent,
    workspace,
    children: content,
  }: {
    tile: STabs.Tile;
    parent: Tile | undefined;
    workspace: FreecadWorkspace;
    children: Snippet<[]>;
  } = $props();

  const acceptsStabsData = createTileTypeGuard(STabs);
  const floatingWindow = $derived(workspace.findFloatingWindowForTile(tile.id));
</script>

<DropOverlay
  {tile}
  accepts={acceptsStabsData}
  resolve={({ data, parts }) => {
    if (parts.hpart === undefined || parts.vpart === undefined) {
      return undefined;
    }
    const isCenter = parts.hpart === 'center' && parts.vpart === 'center';
    if (floatingWindow && !isCenter) {
      return undefined;
    }
    const sourceWindow = workspace.findFloatingWindowForTile(data.id);
    if (sourceWindow) {
      if (isCenter || sourceWindow.id === floatingWindow?.id) {
        return undefined;
      }
    } else if (isCenter && !canTabifyTabs(tile, data)) {
      return undefined;
    }
    return parts;
  }}
  onDrop={(dropContext) => workspace.handleTabsDrop(tile, parent, dropContext)}
>
  {#snippet children(overlay)}
    {#if tile.children[tile.selectedTab]}
      <div
        data-tabs-content
        data-over={isOver(overlay.droppable)}
        data-hpart={overlay.hpart}
        data-vpart={overlay.vpart}
        {@attach drop(overlay.droppable)}
      >
        {@render content()}
      </div>
    {:else}
      <div
        data-tabs-empty
        data-over={isOver(overlay.droppable)}
        data-hpart={overlay.hpart}
        data-vpart={overlay.vpart}
        {@attach drop(overlay.droppable)}
      >
        <FcIcon name="cube" size={40} />
        <span class="fc-empty-label">Drop panels here</span>
      </div>
    {/if}
  {/snippet}
</DropOverlay>
