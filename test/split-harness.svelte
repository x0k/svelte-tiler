<script lang="ts">
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import {
    clickSuppression,
    pointerSensor,
    selectionLock,
    touchPointer,
  } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';

  import { fromConstant } from '#lib/shared/registry.js';
  import {
    Panel,
    setTilerContext,
    TilerContext,
    type Tile,
    type Tiles,
  } from '#lib/index.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as Split from '#lib/tiles/split.svelte';
  import * as Tabs from '#lib/tiles/tabs.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';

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

  let layout = $state(
    Split.create({
      gapPx: 0,
      children: [
        { tile: createLeaf('a') },
        { tile: createLeaf('b') },
        { tile: createLeaf('c') },
      ],
    })
  );

  const ctx = new TilerContext({
    dnd,
    definitions: { leaf: Leaf, split: Split, tabs: Tabs, stabs: STabs },
  });
  setTilerContext(ctx);

  function insertFirst() {
    ctx.insertInto<'split'>(layout, 0, {
      children: [createLeaf('new')],
    });
  }

  function removeFirst() {
    ctx.removeChildFrom(layout, 0);
  }
</script>

<div class="wrapper">
  <button onclick={insertFirst}>Insert first</button>
  <button onclick={removeFirst}>Remove first</button>
  <div class="split">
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
  .split {
    width: 100%;
    height: 100%;
  }
  :global([data-split]) {
    width: 100%;
    height: 100%;
  }
  :global([data-split-resizer]) {
    position: absolute;
    top: 0;
    left: 0;
    width: 8px;
    height: 100%;
  }
  .leaf {
    width: 100%;
    height: 100%;
    background: #eee;
  }
</style>
