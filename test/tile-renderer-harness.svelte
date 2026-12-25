<script lang="ts">
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import {
    clickSuppression,
    pointerSensor,
    selectionLock,
    touchPointer,
  } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import type { Snippet } from 'svelte';

  import {
    Panel,
    setTilerContext,
    TilerContext,
    type Tile,
    type Tiles,
  } from '#lib/index.js';
  import { fromConstant, fromRecord } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as Split from '#lib/tiles/split.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';
  import * as Tabs from '#lib/tiles/tabs.svelte';

  const dnd = createDnd({
    platform,
    resolveTarget,
    itemType: itemType<Tile>(),
    plugins: [
      pointerSensor({
        clickSuppression: clickSuppression(),
        lockSelection: selectionLock(),
        touch: touchPointer(),
      }),
    ],
  });
  $effect(() => () => {
    dnd[Symbol.dispose]();
  });

  const createLeaf = Leaf.setup(fromConstant(leaf));
  const createStabs = STabs.setup({
    bars: fromRecord({
      bar,
    }),
    content: fromRecord({
      content,
    }),
  });

  function createRootStabs(title: string): Tiles['stabs'] {
    return createStabs({
      bar: 'bar',
      content: 'content',
      tabs: [[title, createLeaf(title)]],
    });
  }

  const initialRoot = createRootStabs('First');
  let layout: Tile = $state(initialRoot);
  let initialRegistered = $state<string>('unchecked');

  const ctx = new TilerContext({
    dnd,
    definitions: { leaf: Leaf, split: Split, stabs: STabs, tabs: Tabs },
  });
  setTilerContext(ctx);

  function replaceWithSplit() {
    ctx.replace(
      layout,
      Split.create({
        children: [{ tile: layout }, { tile: createRootStabs('Second') }],
      })
    );
  }

  function replaceWithStabs() {
    ctx.replace(layout, createRootStabs('Replaced'));
  }

  function checkInitialRegistered() {
    initialRegistered = String(ctx.getTileById(initialRoot.id) !== undefined);
  }
</script>

<div class="wrapper">
  <button onclick={replaceWithSplit}>Split root</button>
  <button onclick={replaceWithStabs}>Replace stabs root</button>
  <button onclick={checkInitialRegistered}>Check initial registration</button>
  <span data-test-initial-registered>{initialRegistered}</span>
  <Panel bind:layout />
</div>

{#snippet bar(tile: Tiles['stabs'])}
  {const titles = $derived(tile.titles)}
  <div data-test-bar>{titles.join(',')}</div>
{/snippet}

{#snippet content(renderContent: Snippet, tile: Tiles['stabs'])}
  <div data-test-stabs-content>{tile.titles[tile.selectedTab]}</div>
  {@render renderContent()}
{/snippet}

{#snippet leaf(tile: Tiles['leaf'])}
  <div data-test-leaf>{tile.name}</div>
{/snippet}
