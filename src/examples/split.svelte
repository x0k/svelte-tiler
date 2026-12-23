<script lang="ts">
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import {
    clickSuppression,
    pointerSensor,
    selectionLock,
    touchPointer,
  } from '@x0k/svelte-dnd/plugins/pointer-sensor';

  import { Tiler, type Tile, type Tiles } from '#lib/index.js';
  import { fromConstant } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as Split from '#lib/tiles/split.svelte';

  import * as tiles from './tiles.js';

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
      gapPx: 8,
      children: [
        {
          tile: createLeaf('foo'),
          constraints: [{ type: 'minSize', unit: 'px', value: 100 }],
        },
        {
          tile: Split.create({
            gapPx: 8,
            direction: 'column',
            children: [
              {
                tile: createLeaf('bar'),
              },
              {
                tile: createLeaf('baz'),
                constraints: [{ type: 'minSize', unit: '%', value: 20 }],
              },
            ],
          }),
        },
      ],
    })
  );
</script>

<div class="split">
  <Tiler
    bind:layout
    definitions={{ ...tiles, leaf: Leaf, split: Split }}
    {dnd}
  />
</div>

{#snippet leaf(tile: Tiles['leaf'])}
  <div class="leaf">{tile.name}</div>
{/snippet}

<style>
  :global .example .split {
    --color-bg: #f8f8f2;
    --color-success: #a6e22e;
    --color-text: #1e1f1c;

    color: var(--color-text);
    height: 200px;

    [data-split] {
      --resizer-len: calc(var(--gap) + 0.8rem);
      --resizer-offset: calc(-50% - var(--gap) / 2);

      width: 100%;
      height: 100%;
    }
    [data-split-item] {
      position: relative;
    }
    [data-split-resizer] {
      position: absolute;
      z-index: 10;
      inset: 0;
      border-radius: 5px;
      background-color: var(--color-success);
    }
    [data-dir='row'] > [data-split-item] > [data-split-resizer] {
      cursor: col-resize;
      height: 2rem;
      width: var(--resizer-len);
      top: 50%;
      transform: translate(var(--resizer-offset), -50%);
    }
    [data-dir='column'] > [data-split-item] > [data-split-resizer] {
      cursor: row-resize;
      height: var(--resizer-len);
      width: 2rem;
      left: 50%;
      transform: translate(-50%, var(--resizer-offset));
    }
    .leaf {
      width: 100%;
      height: 100%;
      display: flex;
      justify-content: center;
      align-items: center;
      background-color: var(--color-bg);
      border-radius: 5px;
      font-size: larger;
    }
  }
</style>
