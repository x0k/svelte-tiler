<script lang="ts" module>
  import { getContext, setContext, type Snippet } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import { createAttachmentKey } from 'svelte/attachments';

  import type { Draggable } from '@x0k/svelte-dnd';
  import type { Registry } from '#lib/shared/registry.js';
  import {
    insertWithDeduplication,
    type Tile,
    type Tiles,
  } from '#lib/model.js';
  import type { TilerContext } from '#lib/context.js';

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
      id: crypto.randomUUID(),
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
          [HTMLAttributes<HTMLElement>, Tiles['tabs'], number, Draggable<Tile>]
        >
      | undefined
    >;
    empty?: Registry<E, Snippet<[Tiles['tabs']]> | undefined>;
  }

  const TABS_CONTEXT_KEY = Symbol('tabs-context-key');

  export function setup<H extends string, E extends string, A extends string>(
    ctx: TabsContext<H, E, A>
  ) {
    setContext(TABS_CONTEXT_KEY, ctx);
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
  import { untrack } from 'svelte';

  import {
    getRectParts,
    type Direction,
    type EdgePart,
  } from '#lib/shared/spatial.js';
  import {
    currentPointOf,
    drag,
    drop,
    elementOf,
    isDragged,
    isOver,
    payloadOf,
    type DeepReadonly,
    type DragOperation,
    type Droppable,
  } from '@x0k/svelte-dnd';

  import { getTilerContext } from '#lib/context.js';
  import type { TileInsertData, TileProps } from '#lib/model.js';
  import {
    createTileDraggable,
    createTileDroppable,
    getTileDragSourceInfo,
    isOwnChild,
    type TileDraggable,
    type TileDroppable,
  } from '#lib/dnd.js';

  let { tile = $bindable(), parent, child }: TileProps<'tabs'> = $props();

  // Props bound to an array slot can read a neighboring tile after the source
  // is removed in `onBeforeDrop` but before Svelte flushes the updated bindings.
  // Keep the tile references created for this component instance for hooks.
  const ownTile = untrack(() => tile);
  const ownParent = untrack(() => parent);

  // Scope entity ids to this component instance so a tile moved elsewhere can
  // mount fresh entities before this instance's cleanup disposes the old ones.
  const instanceId = crypto.randomUUID();
  const contentDroppableId = `tabs:${instanceId}:content`;
  const spacerDroppableId = `tabs:${instanceId}:spacer`;
  const tabDroppableId = (childId: string) =>
    `tabs:${instanceId}:tab:${childId}`;
  const tabDraggableId = (childId: string) =>
    `tabs:${instanceId}:draggable:${childId}`;

  const tabEntities = new Map<
    string,
    { draggable: TileDraggable; droppable: TileDroppable }
  >();

  const ctx = getTilerContext();
  const tabsCtx = getContext<TabsContext | undefined>(TABS_CONTEXT_KEY);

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
    draggable: Draggable<Tile>
  ): draggable is Draggable<Tiles['tabs'], Tile> {
    const data = payloadOf(draggable);
    return (
      data?.type === 'tabs' &&
      !(
        isOwnChild(draggable, ownTile.id) &&
        data.children.length === 1 &&
        ownTile.children.length === 1 &&
        data.children[0].id === ownTile.children[0].id
      )
    );
  }

  function snapshotTabs(
    data: DeepReadonly<Tiles['tabs']> | undefined
  ): Tiles['tabs'] | undefined {
    return data === undefined
      ? undefined
      : ($state.snapshot(data) as unknown as Tiles['tabs']);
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

  // Non-reactive identity cache: the $state fields carry the reactivity.
  const segmentedStates = new Map<string, SegmentedState>();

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
    const validChildren = new Set<string>();
    for (const c of ownTile.children) {
      validDroppables.add(tabDroppableId(c.id));
      validChildren.add(c.id);
    }
    for (const key of segmentedStates.keys()) {
      if (!validDroppables.has(key)) {
        segmentedStates.delete(key);
      }
    }
    for (const [childId, entities] of tabEntities) {
      if (!validChildren.has(childId)) {
        entities.draggable[Symbol.dispose]();
        entities.droppable[Symbol.dispose]();
        tabEntities.delete(childId);
      }
    }
  });

  function partsAt(
    droppable: Droppable<Tile>,
    op: DragOperation<Tile>,
    ratio: number
  ) {
    const el = elementOf(droppable);
    if (!el) {
      return undefined;
    }
    const point = currentPointOf(op);
    return getRectParts(el.getBoundingClientRect(), point.x, point.y, ratio);
  }

  function updateSegmentedState(
    state: SegmentedState,
    droppable: Droppable<Tile>,
    op: DragOperation<Tile>,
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
        const tabs = snapshotTabs(data);
        if (tabs) {
          ctx.insertInto<'tabs'>(ownTile, ownTile.children.length, tabs);
        }
      },
    });
  }

  function createSegmentedTabDroppable(
    childId: string,
    index: number,
    draggable: TileDraggable
  ) {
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
        if (!tabs) {
          return;
        }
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
            : isOwnChild(draggable, ownTile.id) &&
              (getTileDragSourceInfo(draggable)?.childIndex ?? Infinity) <= i
        ) {
          i++;
        }
        ctx.insertInto<'tabs'>(ownTile, i, tabs);
      },
    });
    tabEntities.set(childId, { draggable, droppable });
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
        if (!tabs) {
          return;
        }
        const { hpart, vpart } = partsAt(droppable, op, edgeRatio) ?? {};
        const isCenter = hpart === 'center' && vpart === 'center';
        const draggedId = tabs.children[0].id;
        if (isCenter) {
          let i = ownTile.children.findIndex((t) => t.id === draggedId);
          if (i < 0 && isOwnChild(draggable, ownTile.id)) {
            i = getTileDragSourceInfo(draggable)!.childIndex;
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

  $effect(() => {
    const spacer = droppableSpacer;
    const content = contentTarget.droppable;
    return () => {
      spacer[Symbol.dispose]();
      content[Symbol.dispose]();
      for (const entities of tabEntities.values()) {
        entities.draggable[Symbol.dispose]();
        entities.droppable[Symbol.dispose]();
      }
      tabEntities.clear();
    };
  });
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
          {@const payload = create({
            ...tile,
            tabs: [[tile.titles[i], t]],
            selectedTab: 0,
          })}
          {@const draggable = createTileDraggable(ctx, {
            id: tabDraggableId(t.id),
            parentTileId: tile.id,
            childIndex: i,
            data: () => payload,
          })}
          {@const tabTarget = createSegmentedTabDroppable(t.id, i, draggable)}
          {@const props = {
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
          } satisfies HTMLAttributes<HTMLElement>}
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
