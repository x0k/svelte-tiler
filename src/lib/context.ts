import { createContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';

import type {
  TileDnd,
  TileDraggable,
  TileDragSourceInfo,
  TileDropTargetInfo,
  TileDroppable,
  TileOperation,
} from './dnd/index.js';
import type {
  Tile,
  TileComponent,
  TileInsertData,
  Tiles,
  TileType,
} from './model.js';

export const [getTilerContext, setTilerContext] = createContext<TilerContext>();

export interface TileDefinition<T extends TileType> {
  default: TileComponent<T>;
  onRemoveChild: (ctx: TilerContext, tile: Tiles[T], index: number) => void;
  onInsert: (
    ctx: TilerContext,
    tile: Tiles[T],
    index: number,
    data: TileInsertData<T>
  ) => void;
  onClear: (ctx: TilerContext, tile: Tiles[T]) => void;
}

export type TileDefinitions = { [T in TileType]: TileDefinition<T> };

export interface TilerContextOptions<DndType extends TileDnd = TileDnd> {
  definitions: TileDefinitions;
  /**
   * Drag-and-drop context (from `@x0k/svelte-dnd`), created via `createDnd`
   * with the DOM platform and the plugins you need (at minimum
   * `pointerSensor()` for drags to work).
   */
  dnd: DndType;
}

export class TilerContext<DndType extends TileDnd = TileDnd> {
  protected registry = new FinalizationRegistry<string>((id) => {
    this.tiles.delete(id);
  });
  protected tiles = new SvelteMap<string, WeakRef<Tile>>();
  protected parents = new WeakMap<Tile, Tile>();
  protected depths = new WeakMap<Tile, number>();
  protected replacers = new WeakMap<Tile, (tile: Tile) => void>();
  protected dragSourceInfos = new WeakMap<TileDraggable, TileDragSourceInfo>();
  protected dropTargetInfos = new WeakMap<TileDroppable, TileDropTargetInfo>();
  protected removedDragSources = new WeakSet<TileOperation>();
  protected dragSourceIndices = new WeakMap<TileOperation, number>();
  protected dropOperation: TileOperation | undefined;

  constructor(protected readonly options: TilerContextOptions<DndType>) {}

  protected get definitions(): TileDefinitions {
    return this.options.definitions;
  }

  get dnd(): DndType {
    return this.options.dnd;
  }

  /**
   * The operation currently having its source removed by `onBeforeDrop`, if
   * any. Use this instead of `operation(dnd)` when reacting to source removal
   * so concurrent pointer drags don't resolve to another operation.
   */
  getDropOperation(): TileOperation | undefined {
    return this.dropOperation;
  }

  withDropOperation(op: TileOperation, fn: () => void) {
    const previous = this.dropOperation;
    this.dropOperation = op;
    try {
      fn();
    } finally {
      this.dropOperation = previous;
    }
  }

  registerTileDragSource(draggable: TileDraggable, info: TileDragSourceInfo) {
    this.dragSourceInfos.set(draggable, info);
  }

  getTileDragSourceInfo(
    draggable: TileDraggable
  ): TileDragSourceInfo | undefined {
    return this.dragSourceInfos.get(draggable);
  }

  removeTileDragSource(op: TileOperation, info: TileDragSourceInfo) {
    if (this.removedDragSources.has(op)) {
      return;
    }
    this.removedDragSources.add(op);
    const parent = this.getTileById(info.parentTileId);
    if (!parent) {
      return;
    }
    const index = parent.children.findIndex((c) => c.id === info.childId);
    if (index >= 0) {
      this.dragSourceIndices.set(op, index);
      this.removeChildFrom(parent, index);
    }
  }

  /** Original child index removed from its parent for this operation. */
  getTileDragSourceIndex(op: TileOperation): number | undefined {
    return this.dragSourceIndices.get(op);
  }

  isOwnChild(draggable: TileDraggable, tileId: string): boolean {
    return this.getTileDragSourceInfo(draggable)?.parentTileId === tileId;
  }

  registerTileDropTarget(droppable: TileDroppable, info: TileDropTargetInfo) {
    this.dropTargetInfos.set(droppable, info);
  }

  getTileDropTargetInfo(
    droppable: TileDroppable
  ): TileDropTargetInfo | undefined {
    return this.dropTargetInfos.get(droppable);
  }

  registerTile(
    tile: Tile,
    parent: Tile | ((tile: Tile) => void),
    depth: number
  ): (() => void) | void {
    this.tiles.set(tile.id, new WeakRef(tile));
    this.registry.register(tile, tile.id);
    this.depths.set(tile, depth);
    if (typeof parent === 'function') {
      this.parents.delete(tile);
      this.replacers.set(tile, parent);
    } else {
      this.replacers.delete(tile);
      this.parents.set(tile, parent);
    }
  }

  getTileById(tileId: string) {
    return this.tiles.get(tileId)?.deref();
  }

  /**
   * Depth of a tile in the layout tree (root tiles are depth `0`).
   * Populated by `Render`, which passes `depth` down the tree.
   */
  getTileDepth(tileId: string): number {
    const tile = this.getTileByIdOrThrow(tileId);
    const depth = this.depths.get(tile);
    if (depth === undefined) {
      throw new Error(`Tile "${tileId}" is not registered with a depth`);
    }
    return depth;
  }

  getTileComponent(tile: Tile) {
    return this.definitions[tile.type].default;
  }

  replace(tile: Tile, replace: Tile) {
    const parent = this.parents.get(tile);
    if (parent) {
      const index = parent.children.findIndex((c) => c.id === tile.id);
      if (index < 0) {
        throw new Error(`Invalid parent for "${tile.id}" tile`);
      }
      parent.children[index] = replace;
      return;
    }
    const replacer = this.replacers.get(tile);
    if (!replacer) {
      throw new Error(`Unregistered tile: "${tile.id}"`);
    }
    replacer(replace);
  }

  replaceTile(tileId: string, replace: Tile) {
    this.replace(this.getTileByIdOrThrow(tileId), replace);
  }

  insertInto<T extends TileType>(
    tile: Tiles[T],
    index: number,
    data: TileInsertData<T>
  ) {
    this.definitions[tile.type].onInsert(this, tile, index, data);
  }

  insertIntoTile<T extends TileType>(
    tileId: string,
    type: T,
    index: number,
    data: TileInsertData<T>
  ) {
    const tile = this.getTileByIdOrThrow(tileId);
    if (tile.type !== type) {
      throw new Error(
        `Tile type mismatch: expected "${type}", but got "${tile.type}"`
      );
    }
    this.insertInto(tile as Tiles[T], index, data);
  }

  removeChildFrom(tile: Tile, index: number) {
    this.definitions[tile.type].onRemoveChild(this, tile as never, index);
  }

  removeChildFromTile(tileId: string, index: number) {
    this.removeChildFrom(this.getTileByIdOrThrow(tileId), index);
  }

  remove(tile: Tile) {
    const parent = this.parents.get(tile);
    if (parent === undefined) {
      this.definitions[tile.type].onClear(this, tile as never);
      return;
    }
    const index = parent.children.findIndex((c) => c.id === tile.id);
    if (index < 0) {
      throw new Error(`Invalid parent for "${tile.id}" tile`);
    }
    this.removeChildFrom(parent, index);
  }

  removeTile(tileId: string) {
    this.remove(this.getTileByIdOrThrow(tileId));
  }

  protected getTileByIdOrThrow(tileId: string) {
    const tile = this.tiles.get(tileId)?.deref();
    if (tile === undefined) {
      throw new Error(`Unable to find tile with "${tileId}" id`);
    }
    return tile;
  }
}
