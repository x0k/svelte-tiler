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

import type { TileDefinitions, TilerContext } from '../context.svelte.js';
import type { Tile } from '../model.js';

/** The DOM platform type used by tiler drag-and-drop contexts. */
export type TilePlatform = typeof import('@x0k/svelte-dnd/platforms/dom/core');

/** The drag-and-drop context carried by a `TilerContext` (see `@x0k/svelte-dnd`). */
export type TileDnd = Dnd<Tile, TilePlatform>;

/** Context capabilities required by `createTileDraggable`. */
export type TileDraggableContext = Pick<
  TilerContext<TileDefinitions, TileDnd>,
  'dnd' | 'registerTileDragSource' | 'removeTileDragSource'
>;

/** Context capabilities required by `createTileDroppable`. */
export type TileDroppableContext = Pick<
  TilerContext<TileDefinitions, TileDnd>,
  'dnd' | 'registerTileDropTarget'
>;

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
  ctx: TileDraggableContext,
  options: CreateTileDraggableOptions
): TileDraggable {
  const entity = createDraggable(ctx.dnd, {
    id: options.id,
    data: options.data,
    onBeforeDrop: ({ op }) => {
      ctx.removeTileDragSource(op, options);
    },
  });
  ctx.registerTileDragSource(entity, options);
  return entity;
}

export interface TileDropTargetInfo {
  /** The tile that owns this drop target's DOM region. */
  getOwnerTileId(): string;
}

export interface CreateTileDroppableOptions<
  Accepted extends Tile,
> extends DroppableOptions<Tile, Accepted, Tile, TilePlatform> {
  /** The tile that owns this drop target's DOM region. */
  getOwnerTileId: () => string;
}

/** Creates a droppable and records it as a tile drop target. */
export function createTileDroppable<Accepted extends Tile>(
  ctx: TileDroppableContext,
  options: CreateTileDroppableOptions<Accepted>
): TileDroppable {
  const entity = createDroppable(ctx.dnd, options);
  ctx.registerTileDropTarget(entity, {
    getOwnerTileId() {
      return options.getOwnerTileId();
    },
  });
  return entity;
}
