import {
  createDraggable,
  createDroppable,
  drag,
  drop,
  type AnyPlatform,
  type Dnd,
  type Draggable,
  type DragOperation,
  type Droppable,
  type DroppableOptions,
  type EntityAttachment,
  type PlatformElement,
} from '@x0k/svelte-dnd';

import type { TilerContext } from '../context.js';
import type { Tile } from '../model.js';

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

/** Attaches both sides of a draggable/droppable pair to one element. */
export function dragAndDrop<
  Item extends Data,
  Data,
  Plat extends AnyPlatform,
>(entities: {
  draggable: Draggable<Item, Data, Plat>;
  droppable: Droppable<Item, Data, Plat>;
}): EntityAttachment<PlatformElement<Plat>> {
  return (node) => {
    const cleanupDrag = drag(entities.draggable)(node);
    const cleanupDrop = drop(entities.droppable)(node);
    return () => {
      cleanupDrop?.();
      cleanupDrag?.();
    };
  };
}

export interface TileDragSourceInfo {
  parentTileId: string;
  /** Stable identity of the dragged child, used to survive index shifts. */
  childId: string;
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

export interface TileDropTargetInfo {
  /** The tile that owns this drop target's DOM region. */
  getOwnerTileId(): string;
  /** The tile that logically owns this target for the operation being dropped. */
  getTargetTileId(op: TileOperation): string | undefined;
}

export interface CreateTileDroppableOptions<
  Accepted extends Tile = Tile,
> extends DroppableOptions<Tile, Accepted, Tile, TilePlatform> {
  /** The tile that owns this drop target's DOM region. */
  getOwnerTileId: () => string;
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
    getOwnerTileId() {
      return options.getOwnerTileId();
    },
    getTargetTileId(op) {
      return options.getTargetTileId?.(op);
    },
  });
  return entity;
}
