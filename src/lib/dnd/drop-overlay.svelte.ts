import {
  currentPointOf,
  elementOf,
  payloadOf,
  sourceOf,
  type Draggable,
} from '@x0k/svelte-dnd';

import type { TilerContext } from '../context.js';
import type { Tile } from '../model.js';
import {
  DEFAULT_EDGE_RATIO,
  getRectParts,
  type EdgePart,
} from '../shared/spatial.js';
import {
  createTileDroppable,
  type TileDraggable,
  type TileDroppable,
  type TileOperation,
  type TilePlatform,
} from './entities.js';

export interface DropPoint {
  readonly x: number;
  readonly y: number;
}

export interface DropRect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

export interface DropParts {
  readonly hpart: EdgePart | undefined;
  readonly vpart: EdgePart | undefined;
}

export interface DropResolveInput<Accepted extends Tile> {
  readonly rect: DropRect;
  readonly point: DropPoint;
  /** Pointer position normalized to the target rect (`0..1`). */
  readonly normalized: DropPoint;
  /** Result of splitting the target rect into a 3x3 grid. */
  readonly parts: DropParts;
  readonly data: Accepted;
  readonly draggable: TileDraggable;
}

export type DropResolver<Accepted extends Tile, Action> = (
  input: DropResolveInput<Accepted>
) => Action | undefined;

export interface DropOverlayState<Action> {
  readonly action: Action | undefined;
  readonly hpart: EdgePart | undefined;
  readonly vpart: EdgePart | undefined;
  readonly point: DropPoint | undefined;
  readonly rect: DropRect | undefined;
  readonly draggable: TileDraggable | undefined;
  readonly droppable: TileDroppable;
  clear(): void;
}

export interface DropGeometry {
  readonly rect: DropRect;
  readonly point: DropPoint;
  readonly normalized: DropPoint;
  readonly parts: DropParts;
}

export interface DropOverlayDropContext<Accepted extends Tile, Action> {
  readonly action: Action;
  readonly data: Accepted;
  readonly draggable: TileDraggable;
  readonly op: TileOperation;
  readonly geometry: DropGeometry;
  /** Source child index before removal, when it could be observed. */
  readonly sourceIndex: number | undefined;
}

export interface CreateDropOverlayOptions<Accepted extends Tile, Action> {
  /** Tile that owns this overlay; used for depth priority and target ids. */
  tile: Tile;
  /** Stable identity within the context. Defaults to a random UUID. */
  id?: string;
  /** Whether a dragged payload can target this overlay. */
  accepts: (data: Tile, draggable: TileDraggable) => data is Accepted;
  /**
   * Resolves the drop action from geometry and payload. Return `undefined`
   * to reject the hit so outer overlays can claim the drop.
   */
  resolve?: DropResolver<Accepted, Action>;
  onDrop: (context: DropOverlayDropContext<Accepted, Action>) => void;
  /** Edge band ratio used for `parts` and the default grid resolver. @default 0.1 */
  edgeRatio?: number;
  /** Local priority within the same tile depth. @default 0 */
  priority?: number;
  /**
   * Target tile id consulted when a dragged child is removed from a split
   * (defaults to `tile.id`). Use the split owner for edge actions.
   */
  getTargetTileId?: (
    action: Action | undefined,
    op: TileOperation
  ) => string | undefined;
  /**
   * Remove the dragged tile child from its source parent before `onDrop`.
   * Safe for draggables that already remove their source in `onBeforeDrop`.
   * @default true
   */
  removeSource?: boolean;
}

function geometryAt(
  rect: DropRect,
  point: DropPoint,
  edgeRatio: number
): DropGeometry {
  return {
    rect,
    point,
    normalized: {
      x: rect.width === 0 ? 0 : (point.x - rect.left) / rect.width,
      y: rect.height === 0 ? 0 : (point.y - rect.top) / rect.height,
    },
    parts: getRectParts(rect, point.x, point.y, edgeRatio),
  };
}

function readGeometry(
  droppable: TileDroppable,
  op: TileOperation,
  edgeRatio: number
): DropGeometry | undefined {
  const el = elementOf(droppable);
  return el
    ? geometryAt(el.getBoundingClientRect(), currentPointOf(op), edgeRatio)
    : undefined;
}

export function createDropOverlay<Accepted extends Tile, Action = DropParts>(
  ctx: TilerContext,
  options: CreateDropOverlayOptions<Accepted, Action>
): DropOverlayState<Action> {
  const id = options.id ?? `drop-overlay:${crypto.randomUUID()}`;
  let action = $state.raw<Action | undefined>(undefined);
  let hpart = $state.raw<EdgePart | undefined>(undefined);
  let vpart = $state.raw<EdgePart | undefined>(undefined);
  let point = $state.raw<DropPoint | undefined>(undefined);
  let rect = $state.raw<DropRect | undefined>(undefined);
  let activeDraggable = $state.raw<TileDraggable | undefined>(undefined);

  function clear() {
    action = undefined;
    hpart = undefined;
    vpart = undefined;
    point = undefined;
    rect = undefined;
    activeDraggable = undefined;
  }

  function edgeRatio(): number {
    return options.edgeRatio ?? DEFAULT_EDGE_RATIO;
  }

  function acceptedData(draggable: TileDraggable): Accepted | undefined {
    const data = payloadOf(draggable);
    return data !== undefined && options.accepts(data, draggable)
      ? data
      : undefined;
  }

  function resolveAction(
    input: DropResolveInput<Accepted>
  ): Action | undefined {
    const resolve = options.resolve;
    if (resolve) {
      return resolve(input);
    }
    // When `resolve` is omitted, `Action` is `DropParts` (the default).
    const { hpart, vpart } = input.parts;
    return hpart === undefined || vpart === undefined
      ? undefined
      : (input.parts as Action);
  }

  function resolveGeometry(
    geometry: DropGeometry,
    data: Accepted,
    draggable: TileDraggable
  ): Action | undefined {
    return resolveAction({
      rect: geometry.rect,
      point: geometry.point,
      normalized: geometry.normalized,
      parts: geometry.parts,
      data,
      draggable,
    });
  }

  function resolveAt(
    op: TileOperation,
    data: Accepted,
    draggable: TileDraggable
  ) {
    const geometry = readGeometry(droppable, op, edgeRatio());
    if (!geometry) {
      return undefined;
    }
    return {
      action: resolveGeometry(geometry, data, draggable),
      geometry,
    };
  }

  function updateState(op: TileOperation, draggable: TileDraggable) {
    const data = acceptedData(draggable);
    if (data === undefined) {
      clear();
      return;
    }
    const resolved = resolveAt(op, data, draggable);
    if (!resolved || resolved.action === undefined) {
      clear();
      return;
    }
    action = resolved.action;
    hpart = resolved.geometry.parts.hpart;
    vpart = resolved.geometry.parts.vpart;
    point = resolved.geometry.point;
    rect = resolved.geometry.rect;
    activeDraggable = draggable;
  }

  function currentAction(op: TileOperation): Action | undefined {
    const draggable = sourceOf(op);
    if (!draggable) {
      return undefined;
    }
    const data = acceptedData(draggable);
    if (data === undefined) {
      return undefined;
    }
    return resolveAt(op, data, draggable)?.action;
  }

  const droppable = createTileDroppable<Accepted>(ctx, {
    id,
    getOwnerTileId: () => options.tile.id,
    get priority() {
      return options.priority ?? 0;
    },
    getTargetTileId: (op) =>
      options.getTargetTileId
        ? options.getTargetTileId(currentAction(op), op)
        : options.tile.id,
    accepts: (
      draggable
    ): draggable is Draggable<Accepted, Tile, TilePlatform> =>
      acceptedData(draggable) !== undefined,
    detect: ({ point, rect, draggable }) => {
      if (
        point.x < rect.left ||
        point.x > rect.right ||
        point.y < rect.top ||
        point.y > rect.bottom
      ) {
        return null;
      }
      const data = acceptedData(draggable);
      if (data === undefined) {
        return null;
      }
      const geometry = geometryAt(rect, point, edgeRatio());
      return resolveGeometry(geometry, data, draggable) === undefined
        ? null
        : 0;
    },
    onEnter: ({ op, draggable }) => updateState(op, draggable),
    onMove: ({ op, draggable }) => updateState(op, draggable),
    onLeave: () => clear(),
    onDrop: ({ data, draggable, op }) => {
      const resolved = resolveAt(op, data, draggable);
      if (!resolved || resolved.action === undefined) {
        clear();
        return;
      }
      try {
        let sourceIndex = ctx.getTileDragSourceIndex(op);
        const info = ctx.getTileDragSourceInfo(draggable);
        if (info) {
          if (sourceIndex === undefined) {
            const parent = ctx.getTileById(info.parentTileId);
            const index = parent
              ? parent.children.findIndex((child) => child.id === info.childId)
              : -1;
            if (index >= 0) {
              sourceIndex = index;
            }
          }
          if (options.removeSource !== false) {
            ctx.removeTileDragSource(op, info);
          }
        }
        options.onDrop({
          geometry: resolved.geometry,
          action: resolved.action,
          data,
          draggable,
          op,
          sourceIndex,
        });
      } finally {
        clear();
      }
    },
  });

  return {
    get action() {
      return action;
    },
    get hpart() {
      return hpart;
    },
    get vpart() {
      return vpart;
    },
    get point() {
      return point;
    },
    get rect() {
      return rect;
    },
    get draggable() {
      return activeDraggable;
    },
    droppable,
    clear,
  };
}
