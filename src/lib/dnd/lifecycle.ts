import { subscribe } from '@x0k/svelte-dnd';

import type { TileDnd, TileOperation } from './entities.js';

/**
 * Runs `handler` synchronously when a tile drag operation finishes, after
 * `beforeDrop` and the target's `onDrop` have completed (including on error).
 */
export function subscribeTileDropFinish(
  dnd: TileDnd,
  handler: (op: TileOperation) => void
) {
  return subscribe(dnd, 'finish', ({ op }) => handler(op));
}
