<script lang="ts">
  import { SvelteSet } from 'svelte/reactivity';

  import type { Tile } from '#lib/index.js';
  import type * as Leaf from '#lib/tiles/leaf.svelte';

  import pkg from '../../../../package.json' with { type: 'json' };
  import ExplorerNode from '../../components/explorer-node.svelte';
  import { examples, freecadFiles } from '../../docs-data.ts';
  import { getFileExtension, type TreeNode } from '../../file-tree.ts';
  import type { FreecadWorkspace } from '../workspace.svelte.ts';
  import AboutDialog from './about-dialog.svelte';
  import FcIcon, { fcFileIconName } from './fc-icon.svelte';
  import MenuBar from './menu-bar.svelte';
  import PropertyView from './property-view.svelte';
  import ReportView from './report-view.svelte';
  import TasksPanel from './tasks-panel.svelte';

  let {
    tile,
    parent,
    workspace,
  }: {
    tile: Leaf.Tile;
    parent: Tile | undefined;
    workspace: FreecadWorkspace;
  } = $props();

  const openFolders = new SvelteSet<string>();

  function handleKeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  }
</script>

{#if tile.name === 'chrome'}
  <MenuBar {workspace} />
{:else if tile.name === 'status'}
  <div class="fc-statusbar">
    <span class="fc-status-document" title={workspace.selectedPath}>
      <FcIcon name={fcFileIconName(workspace.activeDocTitle)} size={15} />
      <span>Valid, Internal name: {workspace.selectedPathLabel}</span>
    </span>
    <span class="fc-status-hint">
      Drag tabs to dock, split, or tabify · Drag floating title bars to tile
      edges to dock
    </span>
    <span class="fc-status-counts">
      {workspace.openPanelsCount} panels · {workspace.floatingCount} floating ·
      v{pkg.version}
    </span>
  </div>

  <AboutDialog open={workspace.aboutOpen} onclose={workspace.closeAbout} />
{:else if tile.name === 'model-tree'}
  <div class="fc-model-panel">
    <div class="fc-model-tree" role="tree" tabindex="0">
      <div
        class="fc-tree-doc"
        role="treeitem"
        aria-expanded="true"
        aria-selected="false"
        tabindex="-1"
      >
        <span class="fc-tree-caret">
          <FcIcon name="chevron-down" size={11} />
        </span>
        <span class="fc-tree-doc-icon">
          <FcIcon name="cube" size={18} />
        </span>
        <span class="label">svelte-tiler</span>
      </div>
      {#each workspace.tree as node (node.id)}
        <ExplorerNode
          {node}
          level={2}
          indentStep={16}
          selectedPath={workspace.selectedPath}
          openIds={openFolders}
          icon={explorerIcon}
          createDraggable={workspace.createTreeNodeDraggable}
          onFileClick={workspace.onFileClick}
        />
      {/each}
    </div>
  </div>
{:else if tile.name === 'property'}
  <PropertyView
    selectedPath={workspace.selectedPath}
    openTabs={workspace.openDocTabsCount}
    openPanels={workspace.openPanelsCount}
  />
{:else if tile.name === 'tasks'}
  <TasksPanel sections={workspace.tasksSections} />
{:else if tile.name === 'report'}
  <ReportView entries={workspace.logEntries} />
{:else if tile.name.startsWith('example:')}
  <div
    class="example fc-example"
    role="tabpanel"
    onkeydown={handleKeydown}
    onclick={() => workspace.activateDocFromLeaf(tile, parent)}
    tabindex="0"
  >
    {const Example = $derived(await examples[tile.name.slice(8)]())}
    <Example />
  </div>
{:else}
  <div
    class={getFileExtension(tile.name) === 'md' ? 'content' : 'code-preview'}
    role="tabpanel"
    onkeydown={handleKeydown}
    onclick={() => workspace.activateDocFromLeaf(tile, parent)}
    tabindex="0"
  >
    {@html await freecadFiles[tile.name]()}
  </div>
{/if}

{#snippet explorerIcon(node: TreeNode, open: boolean)}
  {#if node.type === 'folder'}
    <FcIcon name={open ? 'folder-open' : 'folder'} size={20} />
  {:else}
    <FcIcon name={fcFileIconName(node.name)} size={20} />
  {/if}
{/snippet}
