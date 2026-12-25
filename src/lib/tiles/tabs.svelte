<script lang="ts" module>
  import type { Draggable } from '@x0k/svelte-dnd';
  import { createContext, type Snippet } from 'svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import type { HTMLAttributes } from 'svelte/elements';

  import type { TileDefinitions, TilerContext } from '#lib/context.js';
  import {
    insertWithDeduplication,
    type Tile as BaseTile,
    type TileBase,
    type TileInsertData,
    type TileProps,
  } from '#lib/model.js';
  import type { Registry } from '#lib/shared/registry.js';
  import { type Direction, DEFAULT_EDGE_RATIO } from '#lib/shared/spatial.js';

  export { DEFAULT_EDGE_RATIO };

  export type HeadersDirection = Direction | 'none';

  export const TILE_TYPE = 'tabs' as const;

  export interface Tile extends TileBase<typeof TILE_TYPE, 'titles'> {
    titles: string[];
    selectedTab: number;
    headersDirection: HeadersDirection;
    // TODO: Make required in v1
    edgeRatio?: number;
    actions?: string;
    tabHeader?: string;
    empty?: string;
  }

  export type InsertData = TileInsertData<Tile>;

  export interface Options<
    H extends string,
    E extends string,
    A extends string,
  > {
    tabs: [string, BaseTile][];
    /** @default "none" */
    headersDirection?: HeadersDirection;
    edgeRatio?: number;
    selectedTab?: number;
    actions?: A;
    tabHeader?: H;
    empty?: E;
  }

  export const DROPPABLE_ATTACHMENT_KEY = createAttachmentKey();
  export const DRAGGABLE_ATTACHMENT_KEY = createAttachmentKey();

  export function create<H extends string, E extends string, A extends string>(
    options: Options<H, E, A>
  ): Tile {
    const children: BaseTile[] = [];
    const titles: string[] = [];
    for (const tab of options.tabs) {
      titles.push(tab[0]);
      children.push(tab[1]);
    }
    return {
      id: crypto.randomUUID(),
      type: TILE_TYPE,
      children,
      titles,
      edgeRatio: options.edgeRatio ?? DEFAULT_EDGE_RATIO,
      headersDirection: options.headersDirection ?? 'none',
      selectedTab: options.selectedTab ?? 0,
      actions: options.actions,
      tabHeader: options.tabHeader,
      empty: options.empty,
    };
  }

  interface ApplySplitOptions {
    type: Direction;
    parent: BaseTile | undefined;
    pivot: Tile;
    offset: number;
    adjacent: Tile;
  }

  interface Context<H extends string, E extends string, A extends string> {
    applySplit?: (options: ApplySplitOptions) => void;
    actions?: Registry<A, Snippet<[Tile]> | undefined>;
    headers?: Registry<
      H,
      | Snippet<[HTMLAttributes<HTMLElement>, Tile, number, TileDraggable]>
      | undefined
    >;
    empty?: Registry<E, Snippet<[Tile]> | undefined>;
  }

  const [getContext, setContext, hasContext] =
    createContext<Context<string, string, string>>();

  export { setContext };

  export function setup<H extends string, E extends string, A extends string>(
    ctx: Context<H, E, A>
  ) {
    setContext(ctx);
    return create<H, E, A>;
  }

  export function onRemoveChild(
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile,
    i: number
  ) {
    const updateSelection = tile.selectedTab >= i;
    tile.children.splice(i, 1);
    tile.titles.splice(i, 1);
    if (tile.children.length === 0) {
      tile.selectedTab = -1;
      ctx.remove(tile);
      return;
    }
    if (updateSelection) {
      tile.selectedTab = Math.max(0, tile.selectedTab - 1);
    }
  }

  export function onClear(
    _ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile
  ) {
    if (tile.children.length > 0) {
      tile.selectedTab = -1;
      tile.children.length = 0;
      tile.titles.length = 0;
    }
  }

  export function onInsert(
    _ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile,
    i: number,
    data: InsertData
  ) {
    tile.selectedTab = insertWithDeduplication(tile, i, {
      titles: data.titles,
      children: data.children,
    });
  }
</script>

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

  import { getTilerContext } from '#lib/context.js';
  import {
    createDropOverlay,
    createTileDraggable,
    createTileDroppable,
    type DropParts,
    type TileDnd,
    type TileDraggable,
    type TileDroppable,
    type TileOperation,
    type TilePlatform,
  } from '#lib/dnd/index.js';
  import { getRectParts, type EdgePart } from '#lib/shared/spatial.js';

  let { tile, parent, child }: TileProps<Tile> = $props();

  // Scope entity ids to this component instance so multiple mounted tabs
  // tiles don't replace each other's registrations.
  const instanceId = $props.id();
  const spacerDroppableId = `tabs:${instanceId}:spacer`;
  const tabDroppableId = (childId: string) =>
    `tabs:${instanceId}:tab:${childId}`;
  const tabDraggableId = (childId: string) =>
    `tabs:${instanceId}:draggable:${childId}`;

  const ctx = getTilerContext<TileDefinitions, TileDnd>();
  const tabsCtx = hasContext() ? getContext() : undefined;

  const actions = $derived(
    (tile.actions !== undefined && tabsCtx?.actions?.get(tile.actions)) ||
      undefined
  );
  const tabHeader = $derived(
    (tile.tabHeader !== undefined && tabsCtx?.headers?.get(tile.tabHeader)) ||
      defaultTabHeader
  );
  const empty = $derived(
    (tile.empty !== undefined && tabsCtx?.empty?.get(tile.empty)) || undefined
  );

  const acceptsTabsData = (data: BaseTile): data is Tile =>
    data.type === TILE_TYPE;

  function acceptsTabs(
    draggable: TileDraggable
  ): draggable is Draggable<Tile, BaseTile, TilePlatform> {
    return acceptsTabsData(payloadOf(draggable));
  }

  function snapshotTabs(data: Tile): Tile {
    return $state.snapshot(data);
  }

  class SegmentedState {
    hpart = $state.raw<EdgePart | undefined>(undefined);
    vpart = $state.raw<EdgePart | undefined>(undefined);

    clear() {
      this.hpart = undefined;
      this.vpart = undefined;
    }
  }

  // Non-reactive identity caches: the $state fields carry the reactivity.
  const segmentedStates = new Map<string, SegmentedState>();

  function createTabDraggable(t: BaseTile, payload: Tile): TileDraggable {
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

  // Drop states and entities of removed children would otherwise accumulate
  // for the whole lifetime of this component.
  $effect(() => {
    const validDroppables = new Set<string>();
    for (const c of tile.children) {
      validDroppables.add(tabDroppableId(c.id));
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

  function createSimpleTabsDroppable() {
    return createTileDroppable(ctx, {
      id: spacerDroppableId,
      getOwnerTileId: () => tile.id,
      accepts: acceptsTabs,
      onDrop({ data }) {
        ctx.insertInto(tile, tile.children.length, snapshotTabs(data));
      },
    });
  }

  function createSegmentedTabDroppable(childId: string, index: number) {
    const id = tabDroppableId(childId);
    const state = segmentedState(id);
    const ratio = tile.headersDirection === 'none' ? 0 : 0.5;
    const droppable = createTileDroppable(ctx, {
      id,
      getOwnerTileId: () => tile.id,
      accepts: acceptsTabs,
      onEnter: ({ droppable, op }) =>
        updateSegmentedState(state, droppable, op, ratio),
      onLeave: () => state.clear(),
      onMove: ({ droppable, op }) =>
        updateSegmentedState(state, droppable, op, ratio),
      onDrop({ data, draggable, droppable, op }) {
        const tabs = snapshotTabs(data);
        // `onLeave` clears `state` before the drop is delivered, and the DOM
        // still has the pre-`onBeforeDrop` layout because the library does not
        // flush updates between the hooks.
        const { hpart, vpart } = partsAt(droppable, op, ratio) ?? {};
        let i = tile.children.findIndex((c) => c.id === childId);
        if (i < 0) {
          i = index;
        } else if (
          tile.headersDirection !== 'none'
            ? (tile.headersDirection === 'row' ? hpart : vpart) === 'end'
            : ctx.getTileDragSourceInfo(draggable)?.parentTileId === tile.id &&
              (ctx.getTileDragSourceIndex(op) ?? Infinity) <= i
        ) {
          i++;
        }
        ctx.insertInto(tile, i, tabs);
      },
    });
    return { droppable, state };
  }

  const contentOverlay = createDropOverlay<Tile, DropParts>(ctx, {
    get tile() {
      return tile;
    },
    id: `tabs:${instanceId}:content`,
    accepts: acceptsTabsData,
    get edgeRatio() {
      return tabsCtx?.applySplit ? (tile.edgeRatio ?? DEFAULT_EDGE_RATIO) : 0;
    },
    onDrop({ action: { hpart, vpart }, data, source, sourceIndex }) {
      const tabs = snapshotTabs(data);
      const isCenter = hpart === 'center' && vpart === 'center';
      if (isCenter) {
        let i = tile.children.findIndex((t) => t.id === tabs.children[0].id);
        if (i < 0 && source?.parentTileId === tile.id) {
          i = sourceIndex ?? tile.children.length;
        }
        ctx.insertInto(tile, i < 0 ? tile.children.length : i, tabs);
      } else if (tabsCtx?.applySplit) {
        tabsCtx.applySplit({
          parent: parent,
          type: hpart === 'start' || hpart === 'end' ? 'row' : 'column',
          pivot: tile,
          adjacent: tabs,
          offset:
            hpart === 'start'
              ? 0
              : hpart === 'end'
                ? 1
                : vpart === 'start'
                  ? 0
                  : 1,
        });
      }
    },
  });

  function handleKeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  }

  const droppableSpacer = $derived(createSimpleTabsDroppable());
</script>

{#snippet defaultTabHeader(
  props: HTMLAttributes<HTMLElement>,
  t: Tile,
  index: number
)}
  <div {...props}>
    {t.titles[index]}
  </div>
{/snippet}

<div data-tabs>
  {#if tile.children[tile.selectedTab]}
    <div data-tabs-bar>
      <div data-tabs-list>
        {#each tile.children as t, i (t.id)}
          {const payload = $derived(
            create({
              ...tile,
              tabs: [[tile.titles[i], t]],
              selectedTab: 0,
            })
          )}
          {const draggable = $derived(createTabDraggable(t, payload))}
          {const tabTarget = $derived(createSegmentedTabDroppable(t.id, i))}
          {const props = $derived({
            [DROPPABLE_ATTACHMENT_KEY]: drop(tabTarget.droppable),
            [DRAGGABLE_ATTACHMENT_KEY]: drag(draggable),
            'data-tabs-header': '',
            role: 'tab',
            tabindex: 0,
            onclick: () => (tile.selectedTab = i),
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
          {@render tabHeader(props, tile, i, draggable)}
        {/each}
      </div>
      <div
        data-tabs-spacer
        {@attach drop(droppableSpacer)}
        data-over={isOver(droppableSpacer)}
      ></div>
      <div data-tabs-actions>
        {@render actions?.(tile)}
      </div>
    </div>
    <div
      data-tabs-content
      {@attach drop(contentOverlay.droppable)}
      data-over={isOver(contentOverlay.droppable)}
      data-hpart={contentOverlay.hpart}
      data-vpart={contentOverlay.vpart}
    >
      {@render child(tile.children[tile.selectedTab])}
    </div>
  {:else}
    <div
      data-tabs-empty
      {@attach drop(contentOverlay.droppable)}
      data-over={isOver(contentOverlay.droppable)}
      data-hpart={contentOverlay.hpart}
      data-vpart={contentOverlay.vpart}
    >
      {@render empty?.(tile)}
    </div>
  {/if}
</div>

<style>
  :global [data-tabs-header] {
    user-select: none;
    cursor: pointer;
    &[data-dragged='true'] {
      cursor: grabbing;
    }
  }
</style>
