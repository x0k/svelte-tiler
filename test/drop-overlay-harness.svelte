<script lang="ts">
  import {
    createDnd,
    createDraggable,
    drag,
    drop,
    isOver,
    itemType,
  } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import {
    clickSuppression,
    pointerSensor,
    selectionLock,
    touchPointer,
  } from '@x0k/svelte-dnd/plugins/pointer-sensor';

  import DropOverlay, {
    type DropResolveInput,
  } from '#lib/components/drop-overlay.svelte';
  import {
    Panel,
    createTileTargetResolver,
    setTilerContext,
    TilerContext,
    type Tile,
    type TileDnd,
  } from '#lib/index.js';
  import { fromConstant } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as Split from '#lib/tiles/split.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';
  import * as Tabs from '#lib/tiles/tabs.svelte';

  let {
    innerRejects = false,
    innerPriority = 0,
    outerPriority = 0,
  }: {
    innerRejects?: boolean;
    innerPriority?: number;
    outerPriority?: number;
  } = $props();

  const createLeaf = Leaf.setup(fromConstant(leaf));

  const definitions = { leaf: Leaf, split: Split, tabs: Tabs, stabs: STabs };
  const ctx: TilerContext<typeof definitions, TileDnd> = new TilerContext({
    get dnd() {
      return dnd;
    },
    definitions,
  });
  const dnd = createDnd({
    platform,
    resolveTarget: createTileTargetResolver(ctx),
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
      children: [{ tile: createLeaf('a') }, { tile: createLeaf('b') }],
    })
  );

  setTilerContext(ctx);

  const source = createDraggable(dnd, {
    id: 'source',
    data: () => createLeaf('source'),
  });

  let dropped = $state('');
  let normalized = $state('');

  function acceptsTile(data: Tile): data is Tile {
    return data.type === 'leaf';
  }

  function resolveInner(input: DropResolveInput<Tile>) {
    normalized = `${input.normalized.x.toFixed(2)},${input.normalized.y.toFixed(2)}`;
    return innerRejects ? undefined : 'inner';
  }
</script>

<div class="wrapper">
  <div class="source" {@attach drag(source)}>Drag source</div>
  <div class="stage">
    <Panel bind:layout />
    <DropOverlay
      tile={layout}
      accepts={acceptsTile}
      priority={outerPriority}
      resolve={() => 'outer'}
      onDrop={({ action }) => {
        dropped = action;
      }}
    >
      {#snippet children(overlay)}
        <div
          class="zone outer"
          data-over={isOver(overlay.droppable)}
          data-action={overlay.action}
          {@attach drop(overlay.droppable)}
        ></div>
      {/snippet}
    </DropOverlay>
    <DropOverlay
      tile={layout.children[0]}
      accepts={acceptsTile}
      priority={innerPriority}
      resolve={resolveInner}
      onDrop={({ action }) => {
        dropped = action;
      }}
    >
      {#snippet children(overlay)}
        <div
          class="zone inner"
          data-over={isOver(overlay.droppable)}
          data-action={overlay.action}
          {@attach drop(overlay.droppable)}
        ></div>
      {/snippet}
    </DropOverlay>
  </div>
  <div class="outside">Outside</div>
  <output data-dropped>{dropped}</output>
  <output data-normalized>{normalized}</output>
</div>

{#snippet leaf(tile: Leaf.Tile)}
  <div class="leaf">{tile.name}</div>
{/snippet}

<style>
  .wrapper {
    width: 300px;
  }
  .source {
    width: 100px;
    height: 30px;
  }
  .stage {
    position: relative;
    width: 300px;
    height: 150px;
  }
  .leaf {
    width: 100%;
    height: 100%;
    background: #eee;
  }
  .outside {
    width: 300px;
    height: 30px;
  }
  .zone {
    position: absolute;
    inset: 0;
  }
  :global([data-split]) {
    width: 100%;
    height: 100%;
  }
</style>
