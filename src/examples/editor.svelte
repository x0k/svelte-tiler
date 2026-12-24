<script lang="ts">
  import {
    createDnd,
    dragHandle,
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
  import { moveBehavior } from '@x0k/svelte-dnd/sortable';
  import type { Snippet } from 'svelte';
  import { SvelteMap } from 'svelte/reactivity';

  import DropOverlay, {
    type DropOverlayDropContext,
    type DropParts,
  } from '#lib/components/drop-overlay.svelte';
  import SortableList from '#lib/components/sortable-list.svelte';
  import {
    createTileTargetResolver,
    createTileTypeGuard,
    dragAndDrop,
    Panel,
    setTilerContext,
    TilerContext,
    type Tile,
    type TileDraggable,
    type Tiles,
  } from '#lib/index.js';
  import type { Constraint } from '#lib/shared/constraints.js';
  import { fromConstant, fromRecord } from '#lib/shared/registry.js';
  import type { Direction } from '#lib/shared/spatial.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as Split from '#lib/tiles/split.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';

  import * as tiles from './tiles.js';

  const names = new Map<string, string>();
  const content = new SvelteMap<string, string>();

  const defaultTitle = 'File';
  const defaultConstraints: Constraint[] = [
    { type: 'minSize', unit: 'px', value: 80 },
    { type: 'minSize', unit: 'weight', value: 0.2 },
  ];
  const createLeaf = Leaf.setup(fromConstant(leaf));
  let count = 0;
  function createTitledLeaf() {
    const leaf = createLeaf('file');
    const nextTitle = `${defaultTitle} (${count})`;
    names.set(leaf.id, nextTitle);
    content.set(leaf.id, `File content (${count++})`);
    return {
      titles: [nextTitle],
      children: [leaf],
    };
  }
  const splitGapPx = 10;
  const createStabs = STabs.setup({
    bars: fromRecord({
      editorBar,
    }),
    content: fromRecord({
      editorContent,
    }),
  });
  let layout: Tile = $state(
    createStabs({
      tabs: [],
      bar: 'editorBar',
      content: 'editorContent',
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
    definitions: { ...tiles, leaf: Leaf, split: Split, stabs: STabs },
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

  function splitPane(
    parent: Tile | undefined,
    pivot: Tiles['stabs'],
    adjacent: Tiles['stabs'],
    type: Direction,
    offset: number
  ) {
    if (parent?.type === 'split' && parent.direction === type) {
      const index =
        parent.children.findIndex((c) => c.id === pivot.id) + offset;
      ctx.insertIntoTile(parent.id, 'split', index, {
        children: [adjacent],
        constraints: [defaultConstraints],
      });
      return;
    }
    const splitTiles = new Array<Split.SplitTileOptions>(2);
    splitTiles[1 - offset] = { tile: pivot, constraints: defaultConstraints };
    splitTiles[offset] = { tile: adjacent, constraints: defaultConstraints };
    ctx.replace(
      parent && parent.children.length < 2 ? parent : pivot,
      Split.create({
        direction: type,
        children: splitTiles,
        gapPx: splitGapPx,
      })
    );
  }

  function tabItems(tile: Tiles['stabs']) {
    return tile.children.map((child, i) => ({
      ...createStabs({
        bar: 'editorBar',
        content: 'editorContent',
        tabs: [[tile.titles[i], child]],
      }),
      id: `tab:${child.id}`,
    }));
  }
</script>

<div class="editor" style="--split-gap: {splitGapPx}px;" bind:this={portalEl}>
  <Panel bind:layout />
</div>

{#snippet trashIcon()}
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 16 16"
  >
    <path
      fill="currentColor"
      d="M14 2h-4c0-1.103-.897-2-2-2S6 .897 6 2H2a.5.5 0 0 0 0 1h.54l.809 9.708A2.513 2.513 0 0 0 5.84 15h4.319a2.514 2.514 0 0 0 2.491-2.292L13.459 3h.54a.5.5 0 0 0 0-1zM8 1c.551 0 1 .449 1 1H7c0-.551.449-1 1-1m3.655 11.625A1.51 1.51 0 0 1 10.16 14H5.841a1.51 1.51 0 0 1-1.495-1.375L3.544 3h8.914l-.802 9.625zM7 5.5v6a.5.5 0 0 1-1 0v-6a.5.5 0 0 1 1 0m3 0v6a.5.5 0 0 1-1 0v-6a.5.5 0 0 1 1 0"
    />
  </svg>
{/snippet}

{#snippet newFileIcon()}
  <svg
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 16 16"
  >
    <path
      fill="currentColor"
      d="M5 14a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h3v2.5A1.5 1.5 0 0 0 9.5 6H12v.025q.516.048 1 .188v-.799c0-.398-.158-.779-.439-1.061L9.647 1.439A1.5 1.5 0 0 0 8.586 1H5a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h2.261a5.6 5.6 0 0 1-.654-1zM9 2.207L11.793 5H9.5a.5.5 0 0 1-.5-.5zM11.5 7a4.5 4.5 0 1 0 0 9a4.5 4.5 0 0 0 0-9m2.5 5h-2v2a.5.5 0 0 1-1 0v-2H9a.5.5 0 0 1 0-1h2V9a.5.5 0 0 1 1 0v2h2a.5.5 0 0 1 0 1"
    />
  </svg>
{/snippet}

{#snippet gripperIcon(d: TileDraggable)}
  <svg
    {@attach dragHandle(d)}
    xmlns="http://www.w3.org/2000/svg"
    width="16"
    height="16"
    viewBox="0 0 16 16"
  >
    <path
      fill="currentColor"
      d="M7 4a1 1 0 1 1-2 0a1 1 0 0 1 2 0m3-1a1 1 0 1 0 0 2a1 1 0 0 0 0-2M6 7a1 1 0 1 0 0 2a1 1 0 0 0 0-2m4 0a1 1 0 1 0 0 2a1 1 0 0 0 0-2m-4 4a1 1 0 1 0 0 2a1 1 0 0 0 0-2m4 0a1 1 0 1 0 0 2a1 1 0 0 0 0-2"
    />
  </svg>
{/snippet}

{#snippet editorBar(tile: Tiles['stabs'])}
  {#if tile.children.length > 0}
    {const items = $derived(tabItems(tile))}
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
        <div data-tabs-bar>
          <div data-tabs-list>
            {#each items as item, i (item.id)}
              {const entities = $derived(sortable.item(item))}
              <div
                data-tabs-header
                role="tab"
                tabindex="0"
                aria-selected={tile.selectedTab === i}
                data-dragged={isDragged(entities.draggable)}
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
                {@attach dragAndDrop(entities)}
              >
                {@render gripperIcon(entities.draggable)}
                <span
                  bind:textContent={
                    () => tile.titles[i],
                    (v) => {
                      tile.titles[i] = v;
                      names.set(tile.children[i].id, v);
                    }
                  }
                  contenteditable
                  spellcheck={false}
                ></span>
                <button
                  onclick={(e) => {
                    e.stopPropagation();
                    const id = tile.children[i].id;
                    ctx.removeChildFrom(tile, i);
                    names.delete(id);
                    content.delete(id);
                  }}
                >
                  {@render trashIcon()}
                </button>
              </div>
            {/each}
          </div>
          <div
            data-tabs-spacer
            data-over={isOver(trailing)}
            {@attach drop(trailing)}
          ></div>
          <div data-tabs-actions>
            {@render editorActions(tile)}
          </div>
        </div>
      {/snippet}
    </SortableList>
  {/if}
{/snippet}

{#snippet editorActions(tile: Tiles['stabs'])}
  <button
    class="button"
    onclick={() => {
      ctx.insertInto<'stabs'>(tile, tile.children.length, createTitledLeaf());
    }}
  >
    {@render newFileIcon()}
  </button>
{/snippet}

{#snippet editorContent(
  renderContent: Snippet,
  tile: Tiles['stabs'],
  parent: Tile | undefined
)}
  <DropOverlay
    {tile}
    accepts={isStabsTile}
    onDrop={({
      action: { hpart, vpart },
      data,
      source,
      sourceIndex,
    }: DropOverlayDropContext<Tiles['stabs'], DropParts>) => {
      const tabs = $state.snapshot(data) as unknown as Tiles['stabs'];
      const isCenter = hpart === 'center' && vpart === 'center';
      if (isCenter) {
        let i = tile.children.findIndex((t) => t.id === tabs.children[0]?.id);
        if (i < 0 && source?.parentTileId === tile.id) {
          i = sourceIndex ?? tile.children.length;
        }
        ctx.insertInto<'stabs'>(tile, i < 0 ? tile.children.length : i, tabs);
      } else {
        splitPane(
          parent,
          tile,
          tabs,
          hpart === 'start' || hpart === 'end' ? 'row' : 'column',
          hpart === 'start'
            ? 0
            : hpart === 'end'
              ? 1
              : vpart === 'start'
                ? 0
                : 1
        );
      }
    }}
  >
    {#snippet children(overlay)}
      {const empty = $derived(!tile.children[tile.selectedTab])}
      <div
        data-tabs-content
        data-empty={empty}
        data-over={isOver(overlay.droppable)}
        data-hpart={overlay.hpart}
        data-vpart={overlay.vpart}
        {@attach drop(overlay.droppable)}
      >
        {#if empty}
          <button
            class="button"
            onclick={() => {
              ctx.insertInto<'stabs'>(tile, 0, createTitledLeaf());
            }}
          >
            {@render newFileIcon()}
            New file
          </button>
        {:else}
          {@render renderContent()}
        {/if}
      </div>
    {/snippet}
  </DropOverlay>
{/snippet}

{#snippet leaf(tile: Tiles['leaf'])}
  <textarea
    bind:value={() => content.get(tile.id), (v) => content.set(tile.id, v!)}
  ></textarea>
{/snippet}

<style>
  :global .example .editor {
    --color-bg: #f8f8f2;
    --color-selected: #ccccc7;
    --color-border: #272822;
    --color-success: #a6e22e;

    color: var(--color-border);
    height: 500px;

    button {
      all: unset;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      &:focus {
        outline: 1px solid var(--color-border);
      }
    }

    .button {
      cursor: pointer;
      padding: 0.5rem;
      border-radius: 10px;
      gap: 0.5rem;
      background-color: var(--color-bg);
      &:hover {
        background: var(--color-selected);
      }
    }

    [data-stabs] {
      height: 100%;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 2px;
      background-color: var(--color-bg);
      border-radius: 10px;
    }
    [data-tabs-bar] {
      display: flex;
      overflow: hidden;
      align-items: center;
      padding: 0.4rem;
    }
    [data-tabs-list] {
      display: flex;
      gap: 0.2rem;
      min-width: 0;
      overflow-x: auto;
      scrollbar-width: thin;
    }
    [data-tabs-spacer] {
      flex-grow: 1;
      height: 100%;
      border-radius: 10px;
      &[data-over='true'] {
        background-color: var(--color-success);
      }
    }
    [data-tabs-actions] {
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }
    [data-tabs-header] {
      user-select: none;
      cursor: pointer;
      flex-shrink: 0;
      display: flex;
      align-items: center;
      width: min-content !important;
      height: min-content !important;
      gap: 0.3rem;
      padding: 0.4rem;
      background-color: var(--color-bg);
      border-radius: 10px;
      &[data-dragged='true'] {
        cursor: grabbing;
      }
      > :first-child {
        cursor: move;
      }
      > span {
        min-width: 1ch;
        padding: 0.1rem 0.3rem;
        text-wrap: nowrap;
      }
      &[aria-selected='true'] {
        background-color: var(--color-selected);
      }
      &[data-over='true'] {
        background-color: var(--color-success);
      }
    }
    [data-tabs-content] {
      flex: 1 1 0;
      display: flex;
      align-items: stretch;
      justify-content: stretch;
      padding: 0.2rem;
      position: relative;
      > textarea {
        flex-grow: 1;
        padding: 0.4rem;
        border-radius: 10px;
        background-color: transparent;
        resize: none;
        border: 1px solid var(--color-border);
      }
      &::after {
        content: '';
        position: absolute;
        pointer-events: none;
        background: var(--color-success);
        border-radius: 10px;
        transition: inset 160ms ease;
      }
      &[data-over='true'] {
        &::after {
          opacity: 0.4;
        }
        &[data-hpart='center'][data-vpart='center']::after {
          inset: 0;
        }

        &[data-hpart='start']::after {
          inset: 0 50% 0 0;
        }

        &[data-hpart='end']::after {
          inset: 0 0 0 50%;
        }

        &[data-hpart='center'][data-vpart='start']::after {
          inset: 0 0 50% 0;
        }

        &[data-hpart='center'][data-vpart='end']::after {
          inset: 50% 0 0 0;
        }
      }
    }
    [data-tabs-content][data-empty='true'] {
      padding: 0;
      align-items: center;
      justify-content: center;
    }
    [data-split] {
      --resizer-len: calc(var(--gap) - 4px);
      --resizer-offset: calc(-50% - var(--gap) / 2);

      height: 100%;
      width: 100%;
    }
    [data-split-item] {
      position: relative;
    }
    [data-split-resizer] {
      position: absolute;
      inset: 0;
    }
    [data-dir='row'] > [data-split-item] > [data-split-resizer] {
      cursor: col-resize;
      width: var(--resizer-len);
      transform: translateX(var(--resizer-offset));
    }
    [data-dir='column'] > [data-split-item] > [data-split-resizer] {
      cursor: row-resize;
      height: var(--resizer-len);
      transform: translateY(var(--resizer-offset));
    }
  }
</style>
