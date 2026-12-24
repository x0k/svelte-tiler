import {
  createDraggable,
  createDroppable,
  drag,
  drop,
  operations,
  sourceOf,
  type Dnd,
  type Draggable,
  type DragOperation,
  type Droppable,
  type DroppableOptions,
  type PointerId,
} from '@x0k/svelte-dnd';
import {
  createSortableList,
  sortableConfig,
  type LayoutPlatform,
  type SortableBehavior,
  type SortableList,
} from '@x0k/svelte-dnd/sortable';

import type { TilerContext } from './context.ts';
import type { Tile, TileInsertData, Tiles, TileType } from './model.js';

/** The DOM platform type used by tiler drag-and-drop contexts. */
export type TilePlatform = typeof import('@x0k/svelte-dnd/platforms/dom/core');

/** The drag-and-drop context carried by a `TilerContext` (see `@x0k/svelte-dnd`). */
export type TileDnd = Dnd<Tile, TilePlatform>;

/** A draggable carrying a `Tile` payload (see `createTileDraggable`). */
export type TileDraggable = Draggable<Tile, Tile, TilePlatform>;

/** A droppable accepting `Tile` payloads (see `createTileDroppable`). */
export type TileDroppable = Droppable<Tile, Tile, TilePlatform>;

/** An active tiler drag operation. */
export type TileOperation = DragOperation<Tile, TilePlatform>;

// ── Tile drag sources ──

export interface TileDragSourceInfo {
  parentTileId: string;
  /** Stable identity of the dragged child, used to survive index shifts. */
  childId: string;
}

/**
 * Attaches drag and drop handlers to a tile child and registers the
 * draggable as its drag source.
 */
export function attachTileChild(
  ctx: TilerContext,
  tile: Tile,
  index: number,
  entities: { draggable: TileDraggable; droppable: TileDroppable }
): (node: Element) => () => void {
  const { draggable, droppable } = entities;
  return (node) => {
    const cleanupDrag = drag(draggable)(node);
    const cleanupDrop = drop(droppable)(node);
    const cleanupSource = ctx.registerTileDragSource(draggable, {
      parentTileId: tile.id,
      childId: tile.children[index].id,
    });
    return () => {
      cleanupSource();
      cleanupDrop?.();
      cleanupDrag?.();
    };
  };
}

function ensureSourceRemoved(ctx: TilerContext, dragId: PointerId): boolean {
  const op = operations(ctx.dnd).get(dragId);
  const source = op ? sourceOf(op) : undefined;
  const info = source ? ctx.getTileDragSourceInfo(source) : undefined;
  if (!op || !info) {
    return false;
  }
  ctx.removeTileDragSource(op, info);
  return true;
}

type SortableDnd<Plat extends TilePlatform> = Dnd<Tile, LayoutPlatform<Plat>>;

function isTile(value: unknown): value is Tile {
  return (
    typeof value === 'object' &&
    value !== null &&
    'id' in value &&
    typeof value.id === 'string' &&
    'type' in value &&
    typeof value.type === 'string' &&
    'children' in value &&
    Array.isArray(value.children)
  );
}

export function createTileTypeGuard<T extends TileType>(type: T) {
  return (value: Tile): value is Tiles[T] => value.type === type;
}

export interface CreateTileSortableOptions<
  T extends TileType,
  Item extends Tiles[T] & Tile,
> {
  getTile: () => Tiles[T] & { readonly type: T };
  items: () => readonly Item[];
  behavior: SortableBehavior<Item, ''>;
  /**
   * Tile-specific rule deciding whether a foreign dragged tile can be
   * inserted into this tile. Should narrow accepted payloads to the shape
   * expected by the tile's `onInsert`.
   */
  accepts: (data: Tile) => data is Tile & TileInsertData<T>;
  /** @default 'x' */
  axis?: 'x' | 'y';
}

/**
 * Creates a single-list sortable for a tile. Foreign drops remove the active
 * source child (once) and insert the dragged item into this tile when
 * `accepts` matches the dragged payload; all other events are delegated to
 * `behavior`. Requires a DnD platform with `layoutRectOf` and must be called
 * during Svelte component, snippet, or block initialization. The returned
 * sortable is not owned by the DnD context; dispose it with `using` or
 * register it with `own(ctx.dnd, sortable)`.
 */
export function createTileSortable<
  T extends TileType,
  Item extends Tiles[T] & Tile,
  Plat extends TilePlatform,
>(
  ctx: TilerContext<SortableDnd<Plat>>,
  {
    getTile,
    items,
    behavior,
    accepts,
    axis = 'x',
  }: CreateTileSortableOptions<T, Item>
): SortableList<Item, '', Tile, Plat> {
  const config = sortableConfig<Item>({
    axis,
    items,
    // The sortable config receives untrusted foreign payloads; validate the
    // basic tile shape before applying the tile-specific `accepts` guard.
    accepts: (data) => isTile(data) && accepts(data),
    onEvent(event, context) {
      if (event.phase === 'drop' && event.source.kind === 'foreign') {
        if (
          event.target &&
          accepts(event.source.item) &&
          ensureSourceRemoved(ctx, event.dragId)
        ) {
          ctx.insertInto<T>(getTile(), event.target.index, event.source.item);
        }
        return;
      }
      behavior(event, context);
    },
  });
  return createSortableList<Item, Tile, Plat>(ctx.dnd, config);
}

export interface CreateTileDraggableOptions {
  /** Stable identity within the context (unique per dragged tile). */
  id: string;
  /** Lazy payload provider, read at drop time. */
  data: () => Tile;
  /** Id of the tile the dragged child currently belongs to. */
  parentTileId: string;
  /** Stable identity of the dragged child, used to survive index shifts. */
  childId: string;
}

/**
 * Creates a draggable for a tile child. On a successful drop the child is
 * removed from its parent tile before the target's `onDrop` runs, mirroring
 * the previous `TileDragSource` behavior. The child is located by `childId`
 * so list shifts cannot remove the wrong sibling.
 */
export function createTileDraggable(
  ctx: TilerContext,
  options: CreateTileDraggableOptions
): TileDraggable {
  const entity = createDraggable(ctx.dnd, {
    id: options.id,
    data: options.data,
    onBeforeDrop: ({ op }) => {
      ctx.withDropOperation(op, () => {
        ctx.removeTileDragSource(op, options);
      });
    },
  });
  ctx.registerTileDragSource(entity, options);
  return entity;
}

// ── Tile drop targets ──

export interface TileDropTargetInfo {
  /** The tile that logically owns this target for the operation being dropped. */
  getTargetTileId(op: TileOperation): string | undefined;
}

export interface CreateTileDroppableOptions<
  Accepted extends Tile = Tile,
> extends Omit<DroppableOptions<Tile, Accepted, Tile, TilePlatform>, 'id'> {
  /** Stable identity within the context. */
  id: string;
  /**
   * The tile this target logically belongs to (defaults to `undefined`).
   * Tile definitions such as `split` consult it when a dragged child is
   * removed to decide whether they may collapse.
   */
  getTargetTileId?: (op: TileOperation) => string | undefined;
}

/** Creates a droppable and records it as a tile drop target. */
export function createTileDroppable<Accepted extends Tile = Tile>(
  ctx: TilerContext,
  options: CreateTileDroppableOptions<Accepted>
): TileDroppable {
  const entity = createDroppable(ctx.dnd, options);
  ctx.registerTileDropTarget(entity, {
    getTargetTileId(op) {
      return options.getTargetTileId?.(op);
    },
  });
  return entity;
}
