<script lang="ts">
  import type { Snippet } from 'svelte';

  import { Panel, setTilerContext, type Tile } from '#lib/index.js';
  import { fromConstant, fromRecord } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';

  import FcTabsBar from './components/fc-tabs-bar.svelte';
  import FcTabsContent from './components/fc-tabs-content.svelte';
  import FcWorkspaceLeaf from './components/fc-workspace-leaf.svelte';
  import { bindFcTabs, FC_TABS_BAR, FC_TABS_CONTENT } from './fc-tabs.ts';
  import { setFloatingLayoutContext } from './tiles/floating-context.ts';
  import { createFreecadWorkspace } from './workspace.svelte.ts';

  import './freecad.css';

  let portalEl: HTMLDivElement | undefined;

  const createLeaf = Leaf.setup(fromConstant(leaf));
  const setupCreateTabs = STabs.setup({
    bars: fromRecord({
      [FC_TABS_BAR]: tabsBar,
    }),
    content: fromRecord({
      [FC_TABS_CONTENT]: tabsContent,
    }),
  });
  const createTabs = bindFcTabs(setupCreateTabs);

  const workspace = createFreecadWorkspace({
    getPortalEl: () => portalEl,
    createLeaf,
    createTabs,
  });

  setTilerContext(workspace.ctx);
  setFloatingLayoutContext(workspace.floatingLayout);

  $effect(() => () => workspace.disposeDnd());
  $effect(() => workspace.subscribeDragCancel());
  $effect(() => workspace.watchFullscreen());
</script>

<div bind:this={portalEl} class="app fc-app">
  <Panel bind:layout={workspace.layout} />
</div>

{#snippet tabsBar(tile: STabs.Tile)}
  <FcTabsBar {tile} {workspace} />
{/snippet}

{#snippet tabsContent(
  renderContent: Snippet,
  tile: STabs.Tile,
  parent: Tile | undefined
)}
  <FcTabsContent {tile} {parent} {workspace}>
    {@render renderContent()}
  </FcTabsContent>
{/snippet}

{#snippet leaf(tile: Leaf.Tile, parent: Tile | undefined)}
  <FcWorkspaceLeaf {tile} {parent} {workspace} />
{/snippet}
