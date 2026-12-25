<script lang="ts">
  import {
    currentPointOf,
    drag,
    drop,
    elementOf,
    isDragged,
    isOver,
    payloadOf,
  } from '@x0k/svelte-dnd';
  import type { Draggable } from '@x0k/svelte-dnd';
  import { createAttachmentKey } from 'svelte/attachments';
  import type { HTMLAttributes } from 'svelte/elements';

  import {
    createTileDraggable,
    createTileDroppable,
    createTileTypeGuard,
    getTilerContext,
    type Tile,
    type TileDraggable,
    type TileDroppable,
    type TileOperation,
    type TilePlatform,
  } from '#lib/index.js';
  import { getRectParts } from '#lib/shared/spatial.js';
  import * as STabs from '#lib/tiles/stabs.svelte';

  import { isExamplePath, isTilePath } from '../../docs-data.ts';
  import { canTabifyTabs, tabsKind } from '../workspace-layout.ts';
  import type { FreecadWorkspace } from '../workspace.svelte.ts';
  import FcIcon, { fcFileIconName } from './fc-icon.svelte';

  const DROPPABLE_ATTACHMENT_KEY = createAttachmentKey();
  const DRAGGABLE_ATTACHMENT_KEY = createAttachmentKey();

  let {
    tile,
    workspace,
  }: {
    tile: STabs.Tile;
    workspace: FreecadWorkspace;
  } = $props();

  const ctx = getTilerContext();
  const instanceId = $props.id();
  const spacerDroppableId = `fc-tabs:${instanceId}:spacer`;
  const tabDroppableId = (childId: string) =>
    `fc-tabs:${instanceId}:tab:${childId}`;
  const tabDraggableId = (childId: string) =>
    `fc-tabs:${instanceId}:draggable:${childId}`;

  const acceptsTabsData = createTileTypeGuard(STabs);

  const selected = $derived(tile.children[tile.selectedTab]);
  const panelGroup = $derived(tabsKind(tile) === 'panel');
  const floatingWindow = $derived(workspace.findFloatingWindowForTile(tile.id));

  function acceptsTabs(
    draggable: TileDraggable
  ): draggable is Draggable<STabs.Tile, Tile, TilePlatform> {
    const data = payloadOf(draggable);
    return acceptsTabsData(data) && canTabifyTabs(tile, data);
  }

  function snapshotTabs(data: STabs.Tile): STabs.Tile {
    return $state.snapshot(data) as unknown as STabs.Tile;
  }

  class SegmentedState {
    hpart = $state.raw<'start' | 'center' | 'end' | undefined>(undefined);
    vpart = $state.raw<'start' | 'center' | 'end' | undefined>(undefined);

    clear() {
      this.hpart = undefined;
      this.vpart = undefined;
    }
  }

  const segmentedStates = new Map<string, SegmentedState>();

  function createTabDraggable(t: Tile, payload: STabs.Tile): TileDraggable {
    return createTileDraggable(ctx, {
      id: tabDraggableId(t.id),
      parentTileId: tile.id,
      childId: t.id,
      data: () => payload,
    });
  }

  function segmentedState(id: string): SegmentedState {
    let state = segmentedStates.get(id);
    if (!state) {
      state = new SegmentedState();
      segmentedStates.set(id, state);
    }
    return state;
  }

  $effect(() => {
    const validDroppables = new Set<string>();
    for (const child of tile.children) {
      validDroppables.add(tabDroppableId(child.id));
    }
    for (const key of segmentedStates.keys()) {
      if (!validDroppables.has(key)) {
        segmentedStates.delete(key);
      }
    }
  });

  function partsAt(droppable: TileDroppable, op: TileOperation, ratio: number) {
    const el = elementOf(droppable);
    if (!el) {
      return undefined;
    }
    const point = currentPointOf(op);
    return getRectParts(el.getBoundingClientRect(), point.x, point.y, ratio);
  }

  function updateSegmentedState(
    state: SegmentedState,
    droppable: TileDroppable,
    op: TileOperation,
    ratio: number
  ) {
    const parts = partsAt(droppable, op, ratio);
    if (parts) {
      state.hpart = parts.hpart;
      state.vpart = parts.vpart;
    }
  }

  const droppableSpacer = createTileDroppable<STabs.Tile>(ctx, {
    id: spacerDroppableId,
    getOwnerTileId: () => tile.id,
    accepts: acceptsTabs,
    onDrop({ data }) {
      const tabs = snapshotTabs(data);
      if (!canTabifyTabs(tile, tabs)) return;
      ctx.insertInto(tile, tile.children.length, tabs);
    },
  });

  function createSegmentedTabDroppable(childId: string, index: number) {
    const id = tabDroppableId(childId);
    const state = segmentedState(id);
    const ratio = 0.5;
    const droppable = createTileDroppable<STabs.Tile>(ctx, {
      id,
      getOwnerTileId: () => tile.id,
      accepts: acceptsTabs,
      onEnter: ({ droppable, op }) =>
        updateSegmentedState(state, droppable, op, ratio),
      onLeave: () => state.clear(),
      onMove: ({ droppable, op }) =>
        updateSegmentedState(state, droppable, op, ratio),
      onDrop({ data, droppable, op }) {
        const tabs = snapshotTabs(data);
        if (!canTabifyTabs(tile, tabs)) return;
        const { hpart } = partsAt(droppable, op, ratio) ?? {};
        let i = tile.children.findIndex((child) => child.id === childId);
        if (i < 0) {
          i = index;
        } else if (hpart === 'end') {
          i++;
        }
        ctx.insertInto(tile, i, tabs);
      },
    });
    return { droppable, state };
  }

  function handleKeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  }
</script>

{#if tile.children.length > 0}
  <div data-tabs-bar>
    <div data-tabs-list>
      {#each tile.children as child, i (child.id)}
        {const payload = $derived(
          workspace.createTabs([[tile.titles[i], child]])
        )}
        {const draggable = $derived(createTabDraggable(child, payload))}
        {const tabTarget = $derived(createSegmentedTabDroppable(child.id, i))}
        {const panelId = $derived(workspace.panelIdForLeaf(child))}
        {const isPanel = $derived(panelId !== undefined)}
        {const title = $derived(tile.titles[i])}
        {const props = $derived({
          [DROPPABLE_ATTACHMENT_KEY]: drop(tabTarget.droppable),
          [DRAGGABLE_ATTACHMENT_KEY]: drag(draggable),
          'data-tabs-header': '',
          role: 'tab',
          tabindex: 0,
          onclick: () => workspace.activateTab(tile, i),
          onkeydown: handleKeydown,
          get 'aria-selected'() {
            return tile.selectedTab === i;
          },
          get 'data-dragged'() {
            return isDragged(draggable);
          },
          get 'data-over'() {
            return isOver(tabTarget.droppable);
          },
          get 'data-hpart'() {
            return tabTarget.state.hpart;
          },
          get 'data-vpart'() {
            return tabTarget.state.vpart;
          },
        } satisfies HTMLAttributes<HTMLElement>)}
        <div
          {...props}
          class={{ 'fc-panel-tab': isPanel, 'fc-doc-tab': !isPanel }}
          ondblclick={(e) => {
            e.stopPropagation();
            if ((e.target as HTMLElement).closest('button')) return;
            workspace.toggleFloatTab(tile, i);
          }}
        >
          {#if !isPanel}
            <FcIcon name={fcFileIconName(title)} size={19} />
          {/if}
          <span class="fc-tab-title">{title}</span>
          <span class="fc-tab-actions">
            {#if !floatingWindow && isPanel}
              <button
                type="button"
                class="fc-icon-btn"
                title="Float panel"
                aria-label={`Float ${title}`}
                onpointerdown={(e) => e.stopPropagation()}
                onclick={(e) => {
                  e.stopPropagation();
                  workspace.floatTab(tile, i);
                }}
              >
                <FcIcon name="float" size={12} />
              </button>
            {/if}
            <button
              type="button"
              class="fc-icon-btn"
              title={isPanel ? 'Hide panel' : 'Close document'}
              aria-label={`Close ${title}`}
              onpointerdown={(e) => e.stopPropagation()}
              onclick={(e) => {
                e.stopPropagation();
                workspace.closeTab(tile, i);
              }}
            >
              <FcIcon name="close" size={11} />
            </button>
          </span>
        </div>
      {/each}
    </div>
    <div
      data-tabs-spacer
      {@attach drop(droppableSpacer)}
      data-over={isOver(droppableSpacer)}
    ></div>
    <div data-tabs-actions>
      {#if !panelGroup}
        {#if selected && isExamplePath(selected.id)}
          <button
            type="button"
            class="fc-icon-btn"
            title="Open example in Svelte playground"
            aria-label="Open example in Svelte playground"
            onclick={() => workspace.openRepl(selected.id)}
          >
            <FcIcon name="playground" size={13} />
          </button>
        {:else if selected && isTilePath(selected.id)}
          <button
            type="button"
            class="fc-icon-btn"
            title="Copy source"
            aria-label="Copy source"
            onclick={() => workspace.copySource(selected.id)}
          >
            <FcIcon name="copy" size={13} />
          </button>
        {/if}
        <button
          type="button"
          class="fc-icon-btn"
          title="Close tab group"
          aria-label="Close tab group"
          onclick={() => workspace.closeTabsGroup(tile)}
        >
          <FcIcon name="close-all" size={13} />
        </button>
      {/if}
    </div>
  </div>
{/if}
