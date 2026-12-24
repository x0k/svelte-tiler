import {
  collisions,
  type Dnd,
  type DragOperation,
  type Droppable,
} from '@x0k/svelte-dnd';

import type { Tile } from '../model.js';
import type {
  TileDropTargetInfo,
  TileDroppable,
  TilePlatform,
} from './entities.js';

export interface TileTargetContext {
  getTileDropTargetInfo(
    droppable: TileDroppable
  ): TileDropTargetInfo | undefined;
  getTileDepth(tileId: string): number;
}

/**
 * Creates a target resolver that ranks eligible tile droppables by owner tile
 * depth (innermost wins), then local priority, then detector score.
 */
export function createTileTargetResolver(
  ctx: TileTargetContext
): <Plat extends TilePlatform>(
  dnd: Dnd<Tile, Plat>,
  op: DragOperation<Tile, Plat>
) => Droppable<Tile, Tile, Plat> | undefined {
  return <Plat extends TilePlatform>(
    dnd: Dnd<Tile, Plat>,
    op: DragOperation<Tile, Plat>
  ) => {
    let best: Droppable<Tile, Tile, Plat> | undefined;
    let bestDepth = -Infinity;
    // `collisions` is already ordered by priority, detector score, then
    // registration order; only a greater tile depth can supersede it.
    for (const candidate of collisions(dnd, op)) {
      const info = ctx.getTileDropTargetInfo(candidate.droppable);
      if (!info) {
        continue;
      }
      const depth = ctx.getTileDepth(info.getOwnerTileId());
      if (depth > bestDepth) {
        best = candidate.droppable;
        bestDepth = depth;
      }
    }
    return best;
  };
}
