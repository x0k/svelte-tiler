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
  type SortableList,
} from '@x0k/svelte-dnd/sortable';

import type { TileDefinitions, TilerContext } from '../context.svelte.js';
import type { Tile, TileInsertData } from '../model.js';
import type { TileDroppable, TilePlatform } from './entities.js';

/** DnD context required by `createTileSortable` and `SortableList`. */
export type TileSortableDnd = Dnd<Tile, LayoutPlatform<TilePlatform>>;

/** Context capabilities required to build a tile sortable. */
export type TileSortableContext = Pick<
  TilerContext<TileDefinitions, TileSortableDnd>,
  | 'dnd'
  | 'getTileDragSourceInfo'
  | 'insertInto'
  | 'registerTileDragSource'
  | 'registerTileDropTarget'
  | 'removeTileDragSource'
>;

function ensureSourceRemoved(
  ctx: TileSortableContext,
  dragId: PointerId
): boolean {
  const op = operations(ctx.dnd).get(dragId);
  const source = op ? sourceOf(op) : undefined;
  const info = source ? ctx.getTileDragSourceInfo(source) : undefined;
  if (!op || !info) {
    return false;
  }
  ctx.removeTileDragSource(op, info);
  return true;
}

export interface CreateTileSortableOptions<
  T extends Tile,
  Item extends T & TileInsertData<T>,
> {
  tile: T;
  items: readonly Item[];
  behavior: SortableBehavior<Item, ''>;
  /**
   * Tile-specific rule deciding whether a foreign dragged tile can be
   * inserted into this tile.
   */
  accepts: (data: Tile) => data is Item;
  /** @default 'x' */
  axis?: 'x' | 'y';
}

/**
 * Creates a single-list sortable for a tile. Foreign drops remove the active
 * source child (once) and insert the dragged item into this tile when
 * `accepts` matches the dragged payload; all other events are delegated to
 * `behavior`. The context's `dnd` type must include `layoutRectOf` and this
 * function must be called during Svelte component, snippet, or block
 * initialization. The returned sortable is not owned by the DnD context;
 * dispose it with `using` or register it with `own(ctx.dnd, sortable)`.
 */
// Tile items already carry a string `id`, but `sortableConfig()`'s conditional
// key option does not reduce for a generic item type. Intersecting with the
// id shape selects the default id-based key path without leaking into the
// public return type below.
type IdentifiedItem<Item> = Item & { readonly id: string };

export function createTileSortable<
  T extends Tile,
  Item extends T & TileInsertData<T>,
>(
  ctx: TileSortableContext,
  options: CreateTileSortableOptions<T, Item>
): SortableList<Item, '', Tile, TilePlatform> {
  const sortable = createSortableList(
    ctx.dnd,
    sortableConfig<IdentifiedItem<Item>, Tile>({
      get axis() {
        return options.axis ?? 'x';
      },
      items: () => options.items,
      accepts: (data): data is IdentifiedItem<Item> => options.accepts(data),
      onEvent(event, context) {
        if (event.phase === 'drop' && event.source.kind === 'foreign') {
          if (
            event.target &&
            options.accepts(event.source.item) &&
            ensureSourceRemoved(ctx, event.dragId)
          ) {
            ctx.insertInto(options.tile, event.target.index, event.source.item);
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
    });
    return droppable;
  }

  function registerItem(
    entities: ReturnType<typeof sortable.item>,
    index: number,
    fallbackChildId: string
  ) {
    const child = options.tile.children[index];
    ctx.registerTileDragSource(entities.draggable, {
      parentTileId: options.tile.id,
      childId: child?.id ?? fallbackChildId,
    });
    register(entities.droppable);
    return entities;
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
      return registerItem(entities, index, item.id);
    },
    itemAt(
      listId: '',
      index: number,
      itemOptions?: Parameters<typeof sortable.itemAt>[2]
    ): ReturnType<typeof sortable.itemAt> {
      const entities = sortable.itemAt(listId, index, itemOptions);
      return registerItem(
        entities,
        index,
        options.items.at(index)?.id ?? entities.draggable.id
      );
    },
    gap(listId: '', index: number) {
      return register(sortable.gap(listId, index));
    },
    edge(item: Item) {
      return sortable.edge(item);
    },
    edgeAt(listId: '', index: number) {
      return sortable.edgeAt(listId, index);
    },
    [Symbol.dispose]() {
      sortable[Symbol.dispose]();
    },
  };
}
