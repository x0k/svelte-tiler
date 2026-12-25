import {
  currentPointOf,
  elementOf,
  payloadOf,
  type Draggable,
} from '@x0k/svelte-dnd';

import type { TileDefinitions, TilerContext } from '../context.svelte.js';
import type { Tile } from '../model.js';
import {
  DEFAULT_EDGE_RATIO,
  getRectParts,
  type EdgePart,
} from '../shared/spatial.js';
import {
  createTileDroppable,
  type TileDraggable,
  type TileDragSourceInfo,
  type TileDnd,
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
  readonly source: TileDragSourceInfo | undefined;
  readonly op: TileOperation;
  readonly geometry: DropGeometry;
  /** Source child index before removal, when it could be observed. */
  readonly sourceIndex: number | undefined;
}

type IsEqual<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2
    ? true
    : false;

export type DropOverlayResolveOptions<Accepted extends Tile, Action> =
  IsEqual<Action, DropParts> extends true
    ? { resolve?: DropResolver<Accepted, Action> }
    : { resolve: DropResolver<Accepted, Action> };

export interface CreateDropOverlayBaseOptions<Accepted extends Tile, Action> {
  /** Tile that owns this overlay; used for depth priority and target ids. */
  tile: Tile;
  /** Stable identity within the context. Defaults to a random UUID. */
  id?: string;
  /** Whether a dragged payload can target this overlay. */
  accepts: (data: Tile) => data is Accepted;
  onDrop: (context: DropOverlayDropContext<Accepted, Action>) => void;
  /** Edge band ratio used for `parts` and the default grid resolver. @default 0.1 */
  edgeRatio?: number;
  /** Local priority within the same tile depth. @default 0 */
  priority?: number;
  /**
   * Remove the dragged tile child from its source parent before `onDrop`.
   * Safe for draggables that already remove their source in `onBeforeDrop`.
   * @default true
   */
  removeSource?: boolean;
}

export type CreateDropOverlayOptions<
  Accepted extends Tile,
  Action,
> = CreateDropOverlayBaseOptions<Accepted, Action> &
  DropOverlayResolveOptions<Accepted, Action>;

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

/** Context capabilities required by `createDropOverlay`. */
export type TileDropOverlayContext = Pick<
  TilerContext<TileDefinitions, TileDnd>,
  | 'dnd'
  | 'getTileById'
  | 'getTileDragSourceIndex'
  | 'getTileDragSourceInfo'
  | 'registerTileDropTarget'
  | 'removeTileDragSource'
>;

export function createDropOverlay<Accepted extends Tile, Action>(
  ctx: TileDropOverlayContext,
  options: CreateDropOverlayOptions<Accepted, Action>
): DropOverlayState<Action> {
  return createDropOverlayWithOptionalResolve(ctx, options);
}

/** @internal The public option types enforce when `resolve` is required. */
export function createDropOverlayWithOptionalResolve<
  Accepted extends Tile,
  Action,
>(
  ctx: TileDropOverlayContext,
  options: CreateDropOverlayBaseOptions<Accepted, Action> & {
    resolve?: DropResolver<Accepted, Action>;
  }
): DropOverlayState<Action> {
  const id = options.id ?? `drop-overlay:${crypto.randomUUID()}`;
  let action = $state.raw<Action | undefined>(undefined);
  let hpart = $state.raw<EdgePart | undefined>(undefined);
  let vpart = $state.raw<EdgePart | undefined>(undefined);
  let point = $state.raw<DropPoint | undefined>(undefined);
  let rect = $state.raw<DropRect | undefined>(undefined);

  function clear() {
    action = undefined;
    hpart = undefined;
    vpart = undefined;
    point = undefined;
    rect = undefined;
  }

  function edgeRatio(): number {
    return options.edgeRatio ?? DEFAULT_EDGE_RATIO;
  }

  function acceptedData(draggable: TileDraggable): Accepted | undefined {
    const data = payloadOf(draggable);
    return options.accepts(data) ? data : undefined;
  }

  function resolveAction(
    input: DropResolveInput<Accepted>
  ): Action | undefined {
    const resolve = options.resolve;
    if (resolve) {
      return resolve(input);
    }
    // `resolve` is optional only when `Action` is exactly `DropParts`.
    const { hpart, vpart } = input.parts;
    return hpart === undefined || vpart === undefined
      ? undefined
      : (input.parts as Action);
  }

  function resolveGeometry(
    geometry: DropGeometry,
    data: Accepted
  ): Action | undefined {
    return resolveAction({
      rect: geometry.rect,
      point: geometry.point,
      normalized: geometry.normalized,
      parts: geometry.parts,
      data,
    });
  }

  function resolveAt(op: TileOperation, data: Accepted) {
    const geometry = readGeometry(droppable, op, edgeRatio());
    if (!geometry) {
      return undefined;
    }
    return {
      action: resolveGeometry(geometry, data),
      geometry,
    };
  }

  function updateState(op: TileOperation, draggable: TileDraggable) {
    const data = acceptedData(draggable);
    if (data === undefined) {
      clear();
      return;
    }
    const resolved = resolveAt(op, data);
    if (!resolved || resolved.action === undefined) {
      clear();
      return;
    }
    action = resolved.action;
    hpart = resolved.geometry.parts.hpart;
    vpart = resolved.geometry.parts.vpart;
    point = resolved.geometry.point;
    rect = resolved.geometry.rect;
  }

  const droppable = createTileDroppable(ctx, {
    id,
    getOwnerTileId: () => options.tile.id,
    get priority() {
      return options.priority ?? 0;
    },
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
      return resolveGeometry(geometry, data) === undefined ? null : 0;
    },
    onEnter: ({ op, draggable }) => updateState(op, draggable),
    onMove: ({ op, draggable }) => updateState(op, draggable),
    onLeave: () => clear(),
    onDrop: ({ data, draggable, op }) => {
      const resolved = resolveAt(op, data);
      if (!resolved || resolved.action === undefined) {
        clear();
        return;
      }
      try {
        let sourceIndex = ctx.getTileDragSourceIndex(op);
        const source = ctx.getTileDragSourceInfo(draggable);
        if (source) {
          if (sourceIndex === undefined) {
            const parent = ctx.getTileById(source.parentTileId);
            const index = parent
              ? parent.children.findIndex(
                  (child) => child.id === source.childId
                )
              : -1;
            if (index >= 0) {
              sourceIndex = index;
            }
          }
          if (options.removeSource !== false) {
            ctx.removeTileDragSource(op, source);
          }
        }
        options.onDrop({
          geometry: resolved.geometry,
          action: resolved.action,
          data,
          source,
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
    droppable,
    clear,
  };
}
