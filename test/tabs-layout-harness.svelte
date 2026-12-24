<script lang="ts">
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import {
    clickSuppression,
    pointerSensor,
    selectionLock,
    touchPointer,
  } from '@x0k/svelte-dnd/plugins/pointer-sensor';

  import {
    Panel,
    setTilerContext,
    TilerContext,
    type Tile,
    type Tiles,
  } from '#lib/index.js';
  import { fromConstant } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as Split from '#lib/tiles/split.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';
  import * as Tabs from '#lib/tiles/tabs.svelte';

  const createLeaf = Leaf.setup(fromConstant(leaf));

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

  function createLayout(): Tile {
    return Tabs.create({
      tabs: [
        ['Foo', createLeaf('Foo')],
        ['Bar', createLeaf('Bar')],
        ['Baz', createLeaf('Baz')],
      ],
    });
  }

  let layout = $state(createLayout());

  const ctx = new TilerContext({
    dnd,
    definitions: { leaf: Leaf, split: Split, tabs: Tabs, stabs: STabs },
  });
  setTilerContext(ctx);
</script>

<div class="wrapper">
  <button onclick={() => (layout = createLayout())}>Replace layout</button>
  <div class="tiler">
    <Panel bind:layout />
  </div>
</div>

{#snippet leaf(tile: Tiles['leaf'])}
  <div class="leaf">{tile.name}</div>
{/snippet}

<style>
  .wrapper {
    width: 400px;
    height: 200px;
  }
  .tiler {
    width: 100%;
    height: 100%;
  }
  :global([data-tabs]) {
    width: 100%;
    height: 100%;
  }
</style>
