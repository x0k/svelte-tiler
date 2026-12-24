<script lang="ts">
  import {
    createDnd,
    drop,
    isDragged,
    isOver,
    itemType,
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
  import type { HTMLAttributes } from 'svelte/elements';

  import DropOverlay, {
    type DropOverlayDropContext,
    type DropParts,
  } from '#lib/components/drop-overlay.svelte';
  import SortableList from '#lib/components/sortable-list.svelte';
  import {
    dragAndDrop,
    createTileTypeGuard,
    createTileTargetResolver,
    setTilerContext,
    TilerContext,
    type Tile,
    type TileDraggable,
    type TileDroppable,
    type Tiles,
  } from '#lib/index.js';
  import Panel from '#lib/panel.svelte';
  import { fromConstant, fromRecord } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';

  import * as tiles from './tiles.js';

  const createLeaf = Leaf.setup(fromConstant(leaf));
  const bars = {
    sortable: sortableBar,
    swap: swapBar,
  };
  const createTabs = STabs.setup({
    bars: fromRecord(bars),
    empty: fromRecord({
      stabs: stabsEmpty,
    }),
  });
  let sortLayout = $state(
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
  const ctx: TilerContext = new TilerContext({
    get dnd() {
      return dnd;
    },
    definitions: { ...tiles, leaf: Leaf, stabs: STabs },
  });
  const dnd = createDnd({
    platform: dndPlatform,
    resolveTarget: createTileTargetResolver(ctx),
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
  setTilerContext(ctx);

  const isStabsTile = createTileTypeGuard('stabs');

  function tabItems(tile: Tiles['stabs'], bar: keyof typeof bars) {
    return tile.children.map((child, i) => ({
      ...createTabs({
        bar,
        tabs: [[tile.titles[i], child]],
      }),
      id: `tab:${child.id}`,
    }));
  }

  function tabAttributes(
    tile: Tiles['stabs'],
    index: number
  ): HTMLAttributes<HTMLDivElement> {
    return {
      class: 'tabs-header',
      role: 'tab',
      tabindex: 0,
      'aria-selected': tile.selectedTab === index,
      onclick: () => (tile.selectedTab = index),
      onkeydown: (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          tile.selectedTab = index;
        }
      },
    };
  }
</script>

<div class="stabs" bind:this={portalEl}>
  <Panel bind:layout={sortLayout} />
  <Panel bind:layout={swapLayout} />
</div>

{#snippet sortableBar(tile: Tiles['stabs'])}
  {const items = $derived(tabItems(tile, 'sortable'))}
  <SortableList
    {tile}
    {items}
    accepts={isStabsTile}
    behavior={moveBehavior({
      live: false,
      onMove({ item, from, to }) {
        if (from) {
          ctx.removeChildFrom(tile, from.index);
        }
        if (to) {
          ctx.insertInto(tile, to.index, item);
        }
      },
    })}
  >
    {#snippet children(sortable)}
      {const trailing = $derived(sortable.gap('', items.length))}
      <div class="tabs-bar" aria-label="Sortable tabs">
        {#each items as item, i (item.id)}
          {const entities = $derived(sortable.item(item))}
          <div
            {...tabAttributes(tile, i)}
            data-dragged={isDragged(entities.draggable)}
            data-indicator={sortable.edge(item)}
            {@attach dragAndDrop(entities)}
          >
            {tile.titles[i]}
          </div>
        {/each}
        {@render tabsBarSpace(trailing, items.length === 0)}
      </div>
    {/snippet}
  </SortableList>
{/snippet}

{#snippet swapBar(tile: Tiles['stabs'])}
  {const items = $derived(tabItems(tile, 'swap'))}
  <SortableList
    {tile}
    {items}
    accepts={isStabsTile}
    behavior={swapBehavior({
      onSwap({ item, from, target, to }) {
        tile.children[from.index] = target.children[0];
        tile.children[to.index] = item.children[0];
        tile.titles[from.index] = target.titles[0];
        tile.titles[to.index] = item.titles[0];
        tile.selectedTab = to.index;
      },
    })}
  >
    {#snippet children(sortable)}
      {const trailing = $derived(sortable.gap('', items.length))}
      <div class="tabs-bar" aria-label="Swap tabs">
        {#each items as item, i (item.id)}
          {const entities = $derived(sortable.item(item))}
          <div
            {...tabAttributes(tile, i)}
            data-over={
              !isDragged(entities.draggable) && isOver(entities.droppable)
                ? 'true'
                : 'false'
            }
            {@attach dragAndDrop(entities)}
          >
            {tile.titles[i]}
          </div>
        {/each}
        {@render tabsBarSpace(trailing, items.length === 0)}
      </div>
    {/snippet}
  </SortableList>
{/snippet}

{#snippet tabsBarSpace(trailing: TileDroppable, empty: boolean)}
  <div
    class="tabs-bar-space"
    data-over={isOver(trailing)}
    {@attach drop(trailing)}
  >
    {#if empty}
      <span class="tabs-bar-placeholder">Drop tabs here</span>
    {/if}
  </div>
{/snippet}

{#snippet stabsContent(tile: Tiles['stabs'], content: string)}
  <DropOverlay
    {tile}
    accepts={(data: Tile, draggable: TileDraggable): data is Tiles['stabs'] =>
      data.type === 'stabs' &&
      !(
        ctx.isOwnChild(draggable, tile.id) &&
        data.children.length === 1 &&
        tile.children.length === 1 &&
        data.children[0].id === tile.children[0].id
      )
    }
    onDrop={({
      data,
      draggable,
      sourceIndex,
    }: DropOverlayDropContext<Tiles['stabs'], DropParts>) => {
      const tabs = $state.snapshot(data) as unknown as Tiles['stabs'];
      let i = tile.children.findIndex((t) => t.id === tabs.children[0]?.id);
      if (i < 0 && ctx.isOwnChild(draggable, tile.id)) {
        i = sourceIndex ?? tile.children.length;
      }
      ctx.insertInto<'stabs'>(tile, i < 0 ? tile.children.length : i, tabs);
    }}
  >
    {#snippet children(overlay)}
      <div
        data-tabs-content
        data-over={
          isOver(overlay.droppable) &&
          overlay.draggable !== undefined &&
          ctx.isOwnChild(overlay.draggable, tile.id)
        }
        {@attach drop(overlay.droppable)}
      >
        {content}
      </div>
    {/snippet}
  </DropOverlay>
{/snippet}

{#snippet stabsEmpty(tile: Tiles['stabs'])}
  {@render stabsContent(tile, 'No tabs')}
{/snippet}

{#snippet leaf(tile: Tiles['leaf'], _index: number, parent: Tile | undefined)}
  {#if parent?.type === 'stabs'}
    {@render stabsContent(parent, tile.name)}
  {:else}
    <div data-tabs-content>{tile.name}</div>
  {/if}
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
      display: flex;
      gap: var(--tabs-gap);
      padding: 0.2rem;
      background-color: var(--color-bg);
      border-radius: 10px;
    }
    .tabs-header {
      position: relative;
      width: min-content;
      height: min-content;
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
      &[data-over='true'] {
        outline: 2px solid var(--color-text);
        outline-offset: -2px;
      }
    }
  }
</style>
