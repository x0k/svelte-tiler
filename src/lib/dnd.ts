import {
  createDraggable,
  createDroppable,
  type AnyPlatform,
  type Dnd,
  type Draggable,
  type DragOperation,
  type Droppable,
  type DroppableOptions,
} from '@x0k/svelte-dnd';

import type { TilerContext } from './context.ts';
import type { Tile } from './model.js';

/** The drag-and-drop context carried by a `TilerContext` (see `@x0k/svelte-dnd`). */
export type TileDnd = Dnd<Tile>;

/** A draggable carrying a `Tile` payload (see `createTileDraggable`). */
export type TileDraggable = Draggable<Tile>;

/** A droppable accepting `Tile` payloads (see `createTileDroppable`). */
export type TileDroppable = Droppable<Tile>;

// ── Tile drag sources ──

export interface TileDragSourceInfo {
  parentTileId: string;
  childIndex: number;
}

const dragSourceInfos = new WeakMap<object, TileDragSourceInfo>();
const dropOperations = new WeakMap<TilerContext, DragOperation<Tile>>();

/**
 * The operation currently having its source removed by `onBeforeDrop`, if
 * any. Use this instead of `operation(dnd)` when reacting to source removal
 * so concurrent pointer drags don't resolve to another operation.
 */
export function getDropOperation(
  ctx: TilerContext
): DragOperation<Tile> | undefined {
  return dropOperations.get(ctx);
}

export interface CreateTileDraggableOptions {
  /** Stable identity within the context (unique per dragged tile). */
  id: string;
  /** Lazy payload provider, read at drop time. */
  data?: () => Tile | undefined;
  /** Id of the tile the dragged child currently belongs to. */
  parentTileId: string;
  /** Index of the dragged child within `parentTileId`. */
  childIndex: number;
}

/**
 * Creates a draggable for a tile child. On a successful drop the child is
 * removed from its parent tile (`removeChildFromTile`) before the target's
 * `onDrop` runs, mirroring the previous `TileDragSource` behavior.
 */
export function createTileDraggable(
  ctx: TilerContext,
  options: CreateTileDraggableOptions
): TileDraggable {
  const entity = createDraggable(ctx.dnd, {
    id: options.id,
    data: options.data,
    onBeforeDrop: ({ op }) => {
      const previous = dropOperations.get(ctx);
      dropOperations.set(ctx, op);
      try {
        ctx.removeChildFromTile(options.parentTileId, options.childIndex);
      } finally {
        if (previous === undefined) {
          dropOperations.delete(ctx);
        } else {
          dropOperations.set(ctx, previous);
        }
      }
    },
  });
  dragSourceInfos.set(entity, {
    parentTileId: options.parentTileId,
    childIndex: options.childIndex,
  });
  return entity;
}

/** Source info recorded by `createTileDraggable`, or `undefined` for foreign draggables. */
export function getTileDragSourceInfo(
  draggable: Draggable<unknown, unknown, AnyPlatform>
): TileDragSourceInfo | undefined {
  return dragSourceInfos.get(draggable);
}

/** Whether `draggable` is a child of the tile with id `tileId`. */
export function isOwnChild(
  draggable: Draggable<unknown, unknown, AnyPlatform>,
  tileId: string
): boolean {
  return dragSourceInfos.get(draggable)?.parentTileId === tileId;
}

// ── Tile drop targets ──

export interface TileDropTargetInfo {
  /** The tile that logically owns this target for the operation being dropped. */
  getTargetTileId(op: DragOperation<Tile>): string | undefined;
}

const dropTargetInfos = new WeakMap<object, TileDropTargetInfo>();

export interface CreateTileDroppableOptions<
  Accepted extends Tile = Tile,
> extends Omit<DroppableOptions<Tile, Accepted, Tile>, 'id'> {
  /** Stable identity within the context. */
  id: string;
  /**
   * The tile this target logically belongs to (defaults to `undefined`).
   * Tile definitions such as `split` consult it when a dragged child is
   * removed to decide whether they may collapse.
   */
  getTargetTileId?: (op: DragOperation<Tile>) => string | undefined;
}

/** Creates a droppable and records it as a tile drop target. */
export function createTileDroppable<Accepted extends Tile = Tile>(
  ctx: TilerContext,
  options: CreateTileDroppableOptions<Accepted>
): TileDroppable {
  const { getTargetTileId, ...droppableOptions } = options;
  const entity = createDroppable(ctx.dnd, droppableOptions);
  dropTargetInfos.set(entity, {
    getTargetTileId: getTargetTileId ?? (() => undefined),
  });
  return entity;
}

/** Target info recorded by `createTileDroppable`, or `undefined` for foreign droppables. */
export function getTileDropTargetInfo(
  droppable: Droppable<unknown, unknown, AnyPlatform>
): TileDropTargetInfo | undefined {
  return dropTargetInfos.get(droppable);
}
