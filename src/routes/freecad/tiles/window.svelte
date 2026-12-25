<script lang="ts" module>
  import type {
    Tile as BaseTile,
    TileBase,
    TileDefinition,
    TileDefinitions,
    TileDnd,
    TileInsertData,
    TileProps,
    TilerContext,
  } from '#lib/index.js';

  export const TILE_TYPE = 'window' as const;

  export const WINDOW_TITLEBAR_DRAG_ID_PREFIX = 'fc-window:titlebar:';

  export function titlebarDraggableId(windowId: string) {
    return `${WINDOW_TITLEBAR_DRAG_ID_PREFIX}${windowId}`;
  }

  export interface Tile extends TileBase<typeof TILE_TYPE, never> {
    x: number;
    y: number;
    width: number;
    height: number;
    z: number;
  }

  export type InsertData = TileInsertData<Tile>;

  export function create(options: {
    id?: string;
    x: number;
    y: number;
    width: number;
    height: number;
    z: number;
    children?: BaseTile[];
  }): Tile {
    return {
      id: options.id ?? crypto.randomUUID(),
      type: TILE_TYPE,
      x: options.x,
      y: options.y,
      width: options.width,
      height: options.height,
      z: options.z,
      children: options.children ?? [],
    };
  }

  export function onInsert(
    _ctx: TilerContext<TileDefinitions, TileDnd>,
    _tile: Tile,
    _index: number,
    _data: InsertData
  ) {}

  export function onRemoveChild(
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: Tile,
    index: number
  ) {
    tile.children.splice(index, 1);
    if (tile.children.length === 0) {
      ctx.remove(tile);
    }
  }

  export const onClear: TileDefinition<Tile>['onClear'] = () => {};
</script>

<script lang="ts">
  import {
    createDraggable,
    currentPointOf,
    drag,
    elementOf,
    isDragged,
  } from '@x0k/svelte-dnd';
  import { untrack } from 'svelte';

  import { getTilerContext } from '#lib/index.js';

  import FcIcon from '../components/fc-icon.svelte';
  import { getFloatingLayoutContext } from './floating-context.ts';

  let { tile, child }: TileProps<Tile> = $props();

  const layout = getFloatingLayoutContext();
  const ctx = getTilerContext();

  const MIN_WIDTH = 320;
  const MIN_HEIGHT = 200;

  const title = $derived(layout.windowTitle(tile));

  let pressPoint: { x: number; y: number } | undefined;
  let dragOrigin:
    | {
        origX: number;
        origY: number;
        pointerX: number;
        pointerY: number;
        maxX: number;
        maxY: number;
      }
    | undefined;

  const windowId = untrack(() => tile.id);
  const initialChild = untrack(() => tile.children[0]);
  const sourceInfo = initialChild
    ? { parentTileId: windowId, childId: initialChild.id }
    : undefined;
  const titlebarDraggable =
    initialChild && sourceInfo
      ? createDraggable(ctx.dnd, {
          id: titlebarDraggableId(windowId),
          data: () => tile.children[0] ?? initialChild,
          onStart({ draggable }) {
            const el = elementOf(draggable);
            const rect = el ? layerRect(el) : undefined;
            if (!rect) {
              dragOrigin = undefined;
              return;
            }
            const start = pressPoint ?? { x: 0, y: 0 };
            dragOrigin = {
              origX: tile.x,
              origY: tile.y,
              pointerX: start.x,
              pointerY: start.y,
              maxX: Math.max(0, rect.width - 80),
              maxY: Math.max(0, rect.height - 32),
            };
            pressPoint = undefined;
            layout.focusWindow(tile.id);
          },
          onMove({ op }) {
            if (!dragOrigin) return;
            const point = currentPointOf(op);
            const nextX = Math.min(
              dragOrigin.maxX,
              Math.max(0, dragOrigin.origX + point.x - dragOrigin.pointerX)
            );
            const nextY = Math.min(
              dragOrigin.maxY,
              Math.max(0, dragOrigin.origY + point.y - dragOrigin.pointerY)
            );
            layout.moveWindow(tile.id, Math.round(nextX), Math.round(nextY));
          },
          onBeforeDrop({ op }) {
            ctx.removeTileDragSource(op, sourceInfo);
          },
        })
      : undefined;

  if (titlebarDraggable && sourceInfo) {
    ctx.registerTileDragSource(titlebarDraggable, sourceInfo);
  }

  let resizeState:
    | {
        pointerId: number;
        startX: number;
        startY: number;
        origWidth: number;
        origHeight: number;
        maxWidth: number;
        maxHeight: number;
      }
    | undefined;

  function layerRect(el: Element) {
    return el.closest('.fc-floating-layer')?.getBoundingClientRect();
  }

  function handleTitlebarPointerDown(e: PointerEvent) {
    if (e.button !== 0) return;
    if (e.target instanceof Element && e.target.closest('button')) return;
    pressPoint = { x: e.clientX, y: e.clientY };
  }

  function startResize(e: PointerEvent) {
    if (e.button !== 0) return;
    const target = e.currentTarget as HTMLElement;
    const rect = layerRect(target);
    if (!rect) return;
    e.preventDefault();
    e.stopPropagation();
    target.setPointerCapture(e.pointerId);
    layout.focusWindow(tile.id);
    resizeState = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      origWidth: tile.width,
      origHeight: tile.height,
      maxWidth: Math.max(MIN_WIDTH, rect.width - tile.x),
      maxHeight: Math.max(MIN_HEIGHT, rect.height - tile.y),
    };
  }

  function resizeWindow(e: PointerEvent) {
    if (!resizeState || resizeState.pointerId !== e.pointerId) return;
    const nextWidth = Math.min(
      resizeState.maxWidth,
      Math.max(
        MIN_WIDTH,
        resizeState.origWidth + e.clientX - resizeState.startX
      )
    );
    const nextHeight = Math.min(
      resizeState.maxHeight,
      Math.max(
        MIN_HEIGHT,
        resizeState.origHeight + e.clientY - resizeState.startY
      )
    );
    layout.resizeWindow(tile.id, Math.round(nextWidth), Math.round(nextHeight));
  }

  function stopResize(e: PointerEvent) {
    if (!resizeState || resizeState.pointerId !== e.pointerId) return;
    const target = e.currentTarget as HTMLElement;
    if (target.hasPointerCapture(e.pointerId)) {
      target.releasePointerCapture(e.pointerId);
    }
    resizeState = undefined;
  }
</script>

<div
  class="fc-float-window"
  data-testid="fc-floating-window"
  data-window-id={tile.id}
  role="dialog"
  tabindex="-1"
  aria-label={`Floating panel: ${title}`}
  style="left: {tile.x}px; top: {tile.y}px; width: {tile.width}px; height: {tile.height}px; z-index: {tile.z};"
  onpointerdown={() => layout.focusWindow(tile.id)}
>
  <div
    class="fc-float-titlebar"
    role="presentation"
    data-dragged={titlebarDraggable ? isDragged(titlebarDraggable) : false}
    onpointerdown={handleTitlebarPointerDown}
    ondblclick={(e) => {
      if ((e.target as HTMLElement).closest('button')) return;
      e.stopPropagation();
      layout.dockWindow(tile.id);
    }}
    {@attach (node) => {
      if (!titlebarDraggable) return;
      return drag(titlebarDraggable)(node);
    }}
  >
    <span class="fc-float-title-icon" aria-hidden="true">
      <FcIcon name="float" size={18} />
    </span>
    <span class="fc-float-title">{title}</span>
    <div class="fc-float-actions">
      <button
        type="button"
        class="fc-window-btn"
        title="Dock panel"
        aria-label={`Dock ${title}`}
        onpointerdown={(e) => e.stopPropagation()}
        onclick={(e) => {
          e.stopPropagation();
          layout.dockWindow(tile.id);
        }}
      >
        <FcIcon name="panel-right" size={13} />
      </button>
      <button
        type="button"
        class="fc-window-btn"
        title="Close floating window"
        aria-label={`Close ${title}`}
        onpointerdown={(e) => e.stopPropagation()}
        onclick={(e) => {
          e.stopPropagation();
          layout.closeWindow(tile.id);
        }}
      >
        <FcIcon name="close" size={12} />
      </button>
    </div>
  </div>

  <div class="fc-float-body">
    {#if tile.children[0]}
      {@render child(tile.children[0])}
    {/if}
  </div>

  <div
    class="fc-float-resize"
    aria-hidden="true"
    onpointerdown={startResize}
    onpointermove={resizeWindow}
    onpointerup={stopResize}
    onpointercancel={stopResize}
  ></div>
</div>
