import {
  operations,
  sourceOf,
  type Dnd,
  type PointerId,
} from '@x0k/svelte-dnd';
import {
  createSortableList,
  sortableConfig,
  type LayoutPlatform,
  type SortableBehavior,
} from '@x0k/svelte-dnd/sortable';

import type { TilerContext } from '../context.js';
import type { Tile, TileInsertData, Tiles, TileType } from '../model.js';
import type { TileDroppable, TilePlatform } from './entities.js';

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

export function createTileTypeGuard<T extends TileType>(type: T) {
  return (value: Tile): value is Tiles[T] => value.type === type;
}

export interface CreateTileSortableOptions<
  T extends TileType,
  Item extends Tiles[T] & Tile,
> {
  tile: Tiles[T] & { readonly type: T };
  items: readonly Item[];
  behavior: SortableBehavior<Item, ''>;
  /**
   * Tile-specific rule deciding whether a foreign dragged tile can be
   * inserted into this tile.
   */
  accepts: (data: Tile) => data is Tile & Tiles[T] & TileInsertData<T>;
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
  options: CreateTileSortableOptions<T, Item>
) {
  const sortable = createSortableList(
    ctx.dnd,
    sortableConfig({
      get axis() {
        return options.axis ?? 'x';
      },
      items: () => options.items,
      accepts: (data) => options.accepts(data),
      onEvent(event, context) {
        if (event.phase === 'drop' && event.source.kind === 'foreign') {
          if (
            event.target &&
            options.accepts(event.source.item) &&
            ensureSourceRemoved(ctx, event.dragId)
          ) {
            ctx.insertInto<T>(
              options.tile,
              event.target.index,
              event.source.item
            );
          }
          return;
        }
        options.behavior(event, context);
      },
    })
  );

  // Sortable entities are created internally by `@x0k/svelte-dnd`, so wrap
  // the factory methods to attach tile ownership metadata to them.
  function register<D extends TileDroppable>(droppable: D): D {
    ctx.registerTileDropTarget(droppable, {
      getOwnerTileId: () => options.tile.id,
      getTargetTileId: () => options.tile.id,
    });
    return droppable;
  }

  return {
    item(
      item: Item,
      itemOptions?: Parameters<typeof sortable.item>[1]
    ): ReturnType<typeof sortable.item> {
      const entities = sortable.item(item, itemOptions);
      const index = options.items.findIndex(
        (candidate) => candidate.id === item.id
      );
      const child = options.tile.children[index];
      ctx.registerTileDragSource(entities.draggable, {
        parentTileId: options.tile.id,
        childId: child?.id ?? item.id,
      });
      register(entities.droppable);
      return entities;
    },
    gap(listId: '', index: number) {
      return register(sortable.gap(listId, index));
    },
    edge(item: Item) {
      return sortable.edge(item);
    },
    [Symbol.dispose]() {
      sortable[Symbol.dispose]();
    },
  };
}
