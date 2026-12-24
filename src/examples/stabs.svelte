<script lang="ts">
  import {
    createDnd,
    drop,
    isDragged,
    isOver,
    itemType,
    own,
    resolveTarget,
  } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import { prepareGhostClone } from '@x0k/svelte-dnd/platforms/dom/ghost';
  import { layoutRectOf } from '@x0k/svelte-dnd/platforms/dom/layout';
  import { ghost } from '@x0k/svelte-dnd/plugins/ghost';
  import {
    clickSuppression,
    pointerSensor,
    selectionLock,
    touchPointer,
  } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import { moveBehavior, swapBehavior } from '@x0k/svelte-dnd/sortable';

  import {
    attachTileChild,
    createTileSortable,
    createTileTypeGuard,
    setTilerContext,
    TilerContext,
    type Tile,
    type Tiles,
  } from '#lib/index.js';
  import Panel from '#lib/panel.svelte';
  import { fromConstant, fromRecord } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';

  import * as tiles from './tiles.js';

  const createLeaf = Leaf.setup(fromConstant(leaf));
  const createTabs = STabs.setup({
    bars: fromRecord({
      sortable: sortableBar,
      swap: swapBar,
    }),
    empty: fromRecord({
      stabs: stabsEmpty,
    }),
  });
  let layout = $state(
    createTabs({
      bar: 'sortable',
      empty: 'stabs',
      tabs: [
        ['Foo', createLeaf('Foo')],
        ['Bar', createLeaf('Bar')],
        ['Baz', createLeaf('Baz')],
      ],
    })
  );
  let swapLayout = $state(
    createTabs({
      bar: 'swap',
      empty: 'stabs',
      tabs: [
        ['Toto', createLeaf('Toto')],
        ['Tata', createLeaf('Tata')],
        ['Titi', createLeaf('Titi')],
      ],
    })
  );

  let portalEl: HTMLDivElement | undefined;
  const dndPlatform = {
    ...platform,
    prepareGhostClone,
    layoutRectOf,
    rootElement: () => {
      if (!portalEl) {
        throw new Error('Portal element is not mounted');
      }
      return portalEl;
    },
  };
  const dnd = createDnd({
    platform: dndPlatform,
    resolveTarget,
    itemType: itemType<Tile>(),
    plugins: [
      pointerSensor({
        clickSuppression: clickSuppression(),
        lockSelection: selectionLock(),
        touch: touchPointer(),
      }),
      ghost(),
    ],
  });
  $effect(() => () => {
    dnd[Symbol.dispose]();
  });
  const ctx = new TilerContext({
    dnd,
    definitions: { ...tiles, leaf: Leaf, stabs: STabs },
  });
  setTilerContext(ctx);

  const isStabsTile = createTileTypeGuard('stabs');

  function tabItems(tile: Tiles['stabs'], bar: string): Tiles['stabs'][] {
    return tile.children.map((child, i) => ({
      id: `tab:${child.id}`,
      type: 'stabs',
      titles: [tile.titles[i]],
      children: [child],
      bar,
      selectedTab: 0,
    }));
  }
</script>

<div class="stabs" bind:this={portalEl}>
  <Panel bind:layout />
  <Panel bind:layout={swapLayout} />
</div>

{#snippet sortableBar(tile: Tiles['stabs'])}
  {const items = $derived(tabItems(tile, 'sortable'))}
  {const sortable = own(
    ctx.dnd,
    createTileSortable(ctx, {
      getTile: () => tile,
      items: () => items,
      accepts: isStabsTile,
      behavior: moveBehavior({
        live: false,
        onMove({ item, from, to }) {
          if (from) {
            ctx.removeChildFrom(tile, from.index);
          }
          if (to) {
            ctx.insertInto(tile, to.index, item);
          }
        },
      }),
    })
  )}
  {const trailing = $derived(sortable.gap('', items.length))}
  <div class="tabs-bar" aria-label="Sortable tabs">
    {#each items as item, i (item.id)}
      {const entities = $derived(sortable.item(item))}
      {const dragged = $derived(isDragged(entities.draggable))}
      <div
        class="tabs-header"
        role="tab"
        tabindex="0"
        aria-selected={tile.selectedTab === i}
        data-dragged={dragged}
        data-indicator={sortable.edge(item)}
        onclick={() => (tile.selectedTab = i)}
        onkeydown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            tile.selectedTab = i;
          }
        }}
        {@attach attachTileChild(ctx, tile, i, entities)}
      >
        {tile.titles[i]}
      </div>
    {/each}
    <div
      class="tabs-bar-space"
      data-over={isOver(trailing)}
      {@attach drop(trailing)}
    >
      {#if items.length === 0}
        <span class="tabs-bar-placeholder">Drop tabs here</span>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet swapBar(tile: Tiles['stabs'])}
  {const items = $derived(tabItems(tile, 'swap'))}
  {const sortable = own(
    ctx.dnd,
    createTileSortable(ctx, {
      getTile: () => tile,
      items: () => items,
      accepts: isStabsTile,
      behavior: swapBehavior({
        onSwap({ item, from, target, to }) {
          tile.children[from.index] = target.children[0];
          tile.children[to.index] = item.children[0];
          tile.titles[from.index] = target.titles[0];
          tile.titles[to.index] = item.titles[0];
          tile.selectedTab = to.index;
        },
      }),
    })
  )}
  {const trailing = $derived(sortable.gap('', items.length))}
  <div class="tabs-bar" aria-label="Swap tabs">
    {#each items as item, i (item.id)}
      {const entities = $derived(sortable.item(item))}
      <div
        class="tabs-header"
        role="tab"
        tabindex="0"
        aria-selected={tile.selectedTab === i}
        data-over={
          !isDragged(entities.draggable) && isOver(entities.droppable)
            ? 'true'
            : 'false'
        }
        onclick={() => (tile.selectedTab = i)}
        onkeydown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            tile.selectedTab = i;
          }
        }}
        {@attach attachTileChild(ctx, tile, i, entities)}
      >
        {tile.titles[i]}
      </div>
    {/each}
    <div
      class="tabs-bar-space"
      data-over={isOver(trailing)}
      {@attach drop(trailing)}
    >
      {#if items.length === 0}
        <span class="tabs-bar-placeholder">Drop tabs here</span>
      {/if}
    </div>
  </div>
{/snippet}

{#snippet stabsEmpty()}
  <div data-tabs-content>No tabs</div>
{/snippet}

{#snippet leaf(tile: Tiles['leaf'])}
  <div data-tabs-content>{tile.name}</div>
{/snippet}

<style>
  :global .example .stabs {
    --color-bg: #f8f8f2;
    --color-selected: #ccccc7;
    --color-text: #1e1f1c;

    color: var(--color-text);
    height: 400px;
    display: flex;
    flex-direction: column;
    gap: 8px;

    [data-stabs] {
      flex: 1;
      min-height: 0;
      display: flex;
      flex-direction: column;
      gap: 8px;
      font-size: larger;
    }
    .tabs-bar {
      --tabs-gap: 0.2rem;
      overflow-x: auto;
      scrollbar-width: thin;
      display: flex;
      gap: var(--tabs-gap);
      padding: 0.2rem;
      background-color: var(--color-bg);
      border-radius: 10px;
    }
    .tabs-header {
      position: relative;
      width: min-content !important;
      height: min-content !important;
      padding: 0.5rem 2rem;
      border-radius: 10px;
      background-color: var(--color-bg);
      &[aria-selected='true'] {
        background-color: var(--color-selected);
      }
      &[data-over='true'] {
        outline: 2px solid var(--color-text);
        outline-offset: -2px;
      }
      &[data-indicator]::after {
        content: '';
        position: absolute;
        top: 0;
        bottom: 0;
        width: 2px;
        border-radius: 1px;
        background-color: var(--color-text);
        pointer-events: none;
      }
      &[data-indicator='before']::after {
        left: calc(var(--tabs-gap) / -2 - 1px);
      }
      &[data-indicator='after']::after {
        right: calc(var(--tabs-gap) / -2 - 1px);
      }
      &[data-dragged='true'] {
        opacity: 0.4;
      }
    }
    .tabs-bar-space {
      flex: 1;
      min-width: 0;
      min-height: 2.6rem;
      display: flex;
      align-items: center;
      justify-content: center;
      border-radius: 10px;
      &[data-over='true'] {
        outline: 2px solid var(--color-text);
        outline-offset: -2px;
      }
    }
    .tabs-bar-placeholder {
      opacity: 0.5;
      font-size: smaller;
      pointer-events: none;
    }
    [data-tabs-content] {
      flex-grow: 1;
      display: flex;
      align-items: center;
      justify-content: center;
      background-color: var(--color-bg);
      border-radius: 15px;
    }
  }
</style>
