import {
  createDraggable,
  createDroppable,
  type Dnd,
  type Draggable,
  type DragOperation,
  type Droppable,
  type DroppableOptions,
} from '@x0k/svelte-dnd';

import type { TilerContext } from './context.ts';
import type { Tile } from './model.js';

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
  childIndex: number;
}

export interface CreateTileDraggableOptions {
  /** Stable identity within the context (unique per dragged tile). */
  id: string;
  /** Lazy payload provider, read at drop time. */
  data: () => Tile;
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
      ctx.withDropOperation(op, () => {
        ctx.removeChildFromTile(options.parentTileId, options.childIndex);
      });
    },
  });
  ctx.registerTileDragSource(entity, {
    parentTileId: options.parentTileId,
    childIndex: options.childIndex,
  });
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
  const { getTargetTileId, ...droppableOptions } = options;
  const entity = createDroppable(ctx.dnd, droppableOptions);
  ctx.registerTileDropTarget(entity, {
    getTargetTileId: getTargetTileId ?? (() => undefined),
  });
  return entity;
}
