<script lang="ts" module>
  import type { Draggable } from '@x0k/svelte-dnd';
  import { createContext, type Snippet } from 'svelte';
  import { createAttachmentKey } from 'svelte/attachments';
  import type { HTMLAttributes } from 'svelte/elements';

  import type { TilerContext } from '#lib/context.js';
  import {
    insertWithDeduplication,
    type Tile,
    type Tiles,
  } from '#lib/model.js';
  import type { Registry } from '#lib/shared/registry.js';

  export type HeadersDirection = Direction | 'none';

  declare module '../model.js' {
    interface TileRegistry {
      tabs: {
        titles: string[];
        selectedTab: number;
        headersDirection: HeadersDirection;
        // TODO: Make required in v1
        edgeRatio?: number;
        actions?: string;
        tabHeader?: string;
        empty?: string;
      };
    }
    interface TileInsertRequirements {
      tabs: 'titles';
    }
  }

  export interface TabsOptions<
    H extends string,
    E extends string,
    A extends string,
  > {
    id?: string;
    tabs: [string, Tile][];
    /** @default "none" */
    headersDirection?: HeadersDirection;
    edgeRatio?: number;
    selectedTab?: number;
    actions?: A;
    tabHeader?: H;
    empty?: E;
  }

  export const DEFAULT_EDGE_RATIO = 0.1;
  export const DROPPABLE_ATTACHMENT_KEY = createAttachmentKey();
  export const DRAGGABLE_ATTACHMENT_KEY = createAttachmentKey();

  export function create<H extends string, E extends string, A extends string>(
    options: TabsOptions<H, E, A>
  ): Tiles['tabs'] {
    const children: Tile[] = [];
    const titles: string[] = [];
    for (const tab of options.tabs) {
      titles.push(tab[0]);
      children.push(tab[1]);
    }
    return {
      id: options.id ?? crypto.randomUUID(),
      type: 'tabs',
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

  interface SplitOptions {
    type: Direction;
    parent: Tile | undefined;
    pivot: Tiles['tabs'];
    offset: number;
    adjacent: Tiles['tabs'];
  }

  interface TabsContext<
    H extends string = string,
    E extends string = string,
    A extends string = string,
  > {
    applySplit?: (options: SplitOptions) => void;
    actions?: Registry<A, Snippet<[Tiles['tabs']]> | undefined>;
    headers?: Registry<
      H,
      | Snippet<
          [HTMLAttributes<HTMLElement>, Tiles['tabs'], number, TileDraggable]
        >
      | undefined
    >;
    empty?: Registry<E, Snippet<[Tiles['tabs']]> | undefined>;
  }

  const [getContext, setContext, hasContext] = createContext<TabsContext>();

  export { setContext };

  export function setup<H extends string, E extends string, A extends string>(
    ctx: TabsContext<H, E, A>
  ) {
    setContext(ctx);
    return create<H, E, A>;
  }

  export function onRemoveChild(
    ctx: TilerContext,
    tile: Tiles['tabs'],
    i: number
  ) {
    if (tile.children.length < 2) {
      ctx.remove(tile);
      return;
    }
    if (tile.selectedTab >= i) {
      tile.selectedTab = Math.max(0, tile.selectedTab - 1);
    }
    tile.children.splice(i, 1);
    tile.titles.splice(i, 1);
  }

  export function onClear(_ctx: TilerContext, tile: Tiles['tabs']) {
    if (tile.children.length > 0) {
      tile.selectedTab = -1;
      tile.children.length = 0;
      tile.titles.length = 0;
    }
  }

  export function onInsert(
    _ctx: TilerContext,
    tile: Tiles['tabs'],
    i: number,
    data: TileInsertData<'tabs'>
  ) {
    tile.selectedTab = insertWithDeduplication<'tabs'>(tile, i, {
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
  import { untrack } from 'svelte';

  import { getTilerContext } from '#lib/context.js';
  import {
    createTileDraggable,
    createTileDroppable,
    type TileDraggable,
    type TileDroppable,
    type TileOperation,
    type TilePlatform,
  } from '#lib/dnd.js';
  import type { TileInsertData, TileProps } from '#lib/model.js';
  import {
    getRectParts,
    type Direction,
    type EdgePart,
  } from '#lib/shared/spatial.js';

  let { tile = $bindable(), parent, child }: TileProps<'tabs'> = $props();

  // Props bound to an array slot can read a neighboring tile after the source
  // is removed in `onBeforeDrop` but before Svelte flushes the updated bindings.
  // Keep the tile references stable for the synchronous drop hooks, but resync
  // them after a flush when this component is reused for a different tile
  // (e.g. the bound layout was replaced with a fresh tree of the same type).
  let ownTile = $state.raw(untrack(() => tile));
  let ownParent = $state.raw(untrack(() => parent));
  $effect(() => {
    ownTile = tile;
    ownParent = parent;
  });

  // Scope entity ids to this component instance so multiple mounted views of
  // the same tile don't replace each other's registrations.
  const instanceId = $props.id();
  const contentDroppableId = `tabs:${instanceId}:content`;
  const spacerDroppableId = `tabs:${instanceId}:spacer`;
  const tabDroppableId = (childId: string) =>
    `tabs:${instanceId}:tab:${childId}`;
  const tabDraggableId = (childId: string) =>
    `tabs:${instanceId}:draggable:${childId}`;

  const ctx = getTilerContext();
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
  const edgeRatio = $derived(
    tabsCtx?.applySplit ? (ownTile.edgeRatio ?? DEFAULT_EDGE_RATIO) : 0
  );

  function acceptsTabs(
    draggable: TileDraggable
  ): draggable is Draggable<Tiles['tabs'], Tile, TilePlatform> {
    const data = payloadOf(draggable);
    return (
      data?.type === 'tabs' &&
      !(
        ctx.isOwnChild(draggable, ownTile.id) &&
        data.children.length === 1 &&
        ownTile.children.length === 1 &&
        data.children[0].id === ownTile.children[0].id
      )
    );
  }

  function snapshotTabs(data: Tiles['tabs']): Tiles['tabs'] {
    return $state.snapshot(data) as unknown as Tiles['tabs'];
  }

  class SegmentedState {
    hpart = $state.raw<EdgePart | undefined>(undefined);
    vpart = $state.raw<EdgePart | undefined>(undefined);

    get isCenter() {
      return this.hpart === 'center' && this.vpart === 'center';
    }

    clear() {
      this.hpart = undefined;
      this.vpart = undefined;
    }
  }

  // Non-reactive identity caches: the $state fields carry the reactivity.
  const segmentedStates = new Map<string, SegmentedState>();
  // Tab drop logic needs the dragged tab's original index after `onBeforeDrop`
  // has removed it from `tile.children`.
  const sourceIndices = new WeakMap<TileDraggable, number>();

  function createTabDraggable(
    t: Tile,
    index: number,
    payload: Tiles['tabs']
  ): TileDraggable {
    const draggable = createTileDraggable(ctx, {
      id: tabDraggableId(t.id),
      parentTileId: tile.id,
      childId: t.id,
      data: () => payload,
    });
    sourceIndices.set(draggable, index);
    return draggable;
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
    const validDroppables = new Set([contentDroppableId]);
    for (const c of ownTile.children) {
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
    return createTileDroppable<Tiles['tabs']>(ctx, {
      id: spacerDroppableId,
      accepts: acceptsTabs,
      getTargetTileId: () => ownTile.id,
      onDrop({ data }) {
        ctx.insertInto<'tabs'>(
          ownTile,
          ownTile.children.length,
          snapshotTabs(data)
        );
      },
    });
  }

  function createSegmentedTabDroppable(childId: string, index: number) {
    const id = tabDroppableId(childId);
    const state = segmentedState(id);
    const ratio = ownTile.headersDirection === 'none' ? 0 : 0.5;
    const droppable = createTileDroppable<Tiles['tabs']>(ctx, {
      id,
      accepts: acceptsTabs,
      getTargetTileId: () => ownTile.id,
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
        let i = ownTile.children.findIndex((c) => c.id === childId);
        if (i < 0) {
          i = index;
        } else if (
          ownTile.headersDirection !== 'none'
            ? (ownTile.headersDirection === 'row' ? hpart : vpart) === 'end'
            : ctx.isOwnChild(draggable, ownTile.id) &&
              (sourceIndices.get(draggable) ?? Infinity) <= i
        ) {
          i++;
        }
        ctx.insertInto<'tabs'>(ownTile, i, tabs);
      },
    });
    return { droppable, state };
  }

  function createSegmentedContentDroppable() {
    const id = contentDroppableId;
    const state = segmentedState(id);
    // Assigned synchronously below; the callbacks only run during a drag.
    let droppable!: TileDroppable;
    droppable = createTileDroppable<Tiles['tabs']>(ctx, {
      id,
      accepts: acceptsTabs,
      // Consulted from `onBeforeDrop` (via split's `onRemoveChild`), before
      // the source is removed — recompute from the operation's current point.
      getTargetTileId: (op) => {
        const parts = partsAt(droppable, op, edgeRatio);
        const isCenter = parts
          ? parts.hpart === 'center' && parts.vpart === 'center'
          : state.isCenter;
        return isCenter ? ownTile.id : ownParent?.id;
      },
      onEnter: ({ droppable, op }) =>
        updateSegmentedState(state, droppable, op, edgeRatio),
      onLeave: () => state.clear(),
      onMove: ({ droppable, op }) =>
        updateSegmentedState(state, droppable, op, edgeRatio),
      onDrop({ data, draggable, droppable, op }) {
        const tabs = snapshotTabs(data);
        const parts =
          partsAt(droppable, op, edgeRatio) ??
          (state.hpart !== undefined && state.vpart !== undefined
            ? { hpart: state.hpart, vpart: state.vpart }
            : undefined);
        if (!parts) {
          return;
        }
        const { hpart, vpart } = parts;
        const isCenter = hpart === 'center' && vpart === 'center';
        const draggedId = tabs.children[0].id;
        if (isCenter) {
          let i = ownTile.children.findIndex((t) => t.id === draggedId);
          if (i < 0 && ctx.isOwnChild(draggable, ownTile.id)) {
            i = sourceIndices.get(draggable) ?? ownTile.children.length;
          }
          ctx.insertInto<'tabs'>(
            ownTile,
            i < 0 ? ownTile.children.length : i,
            tabs
          );
        } else if (tabsCtx?.applySplit) {
          tabsCtx.applySplit({
            parent: ownParent,
            type: hpart === 'start' || hpart === 'end' ? 'row' : 'column',
            pivot: ownTile,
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
    return { droppable, state };
  }

  function handleKeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  }

  const droppableSpacer = $derived(createSimpleTabsDroppable());
  const contentTarget = $derived(createSegmentedContentDroppable());
</script>

{#snippet defaultTabHeader(
  props: HTMLAttributes<HTMLElement>,
  t: Tiles['tabs'],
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
              // Tab drag payloads need their own identity, not the parent tile's.
              id: undefined,
              tabs: [[tile.titles[i], t]],
              selectedTab: 0,
            })
          )}
          {const draggable = $derived(createTabDraggable(t, i, payload))}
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
      {@attach drop(contentTarget.droppable)}
      data-over={isOver(contentTarget.droppable)}
      data-hpart={contentTarget.state.hpart}
      data-vpart={contentTarget.state.vpart}
    >
      {@render child(tile.selectedTab)}
    </div>
  {:else}
    <div
      data-tabs-empty
      {@attach drop(contentTarget.droppable)}
      data-over={isOver(contentTarget.droppable)}
      data-hpart={contentTarget.state.hpart}
      data-vpart={contentTarget.state.vpart}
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
