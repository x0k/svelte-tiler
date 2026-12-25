import { DEV } from 'esm-env';
import { createContext } from 'svelte';
import { SvelteMap } from 'svelte/reactivity';

import { subscribeTileDropFinish } from './dnd/index.js';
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
  protected tiles = new SvelteMap<string, Tile>();
  protected parents = new WeakMap<Tile, Tile>();
  protected depths = new WeakMap<Tile, number>();
  protected replacers = new WeakMap<Tile, (tile: Tile) => void>();
  protected dragSourceInfos = new WeakMap<TileDraggable, TileDragSourceInfo>();
  protected dropTargetInfos = new WeakMap<TileDroppable, TileDropTargetInfo>();
  protected removedDragSources = new WeakSet<TileOperation>();
  protected dragSourceIndices = new WeakMap<TileOperation, number>();
  protected registrationTokens = new WeakMap<Tile, object>();
  protected pendingNormalizations = new WeakMap<
    TileOperation,
    Array<() => void>
  >();
  protected activeSourceRemovalOp: TileOperation | undefined;
  protected sourceRemovalDepth = 0;
  protected finishSubscribed = false;

  constructor(protected readonly options: TilerContextOptions<DndType>) {}

  protected get definitions(): TileDefinitions {
    return this.options.definitions;
  }

  get dnd(): DndType {
    return this.options.dnd;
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
      this.runSourceRemoval(op, () => {
        this.removeChildFrom(parent, index);
      });
    }
  }

  /**
   * Structural normalization caused by removing a drag source (clearing an
   * emptied container, collapsing a split) is deferred until the DnD
   * operation finishes. The target may be the source container itself, or may
   * reuse it as a split pivot, so normalization must run after `onDrop` has
   * applied the destination changes.
   */
  protected runSourceRemoval(op: TileOperation, mutate: () => void) {
    const previous = this.activeSourceRemovalOp;
    this.activeSourceRemovalOp = op;
    this.sourceRemovalDepth++;
    try {
      mutate();
    } finally {
      this.sourceRemovalDepth--;
      this.activeSourceRemovalOp = previous;
    }
  }

  protected deferNormalization(op: TileOperation, normalize: () => void) {
    let pending = this.pendingNormalizations.get(op);
    if (!pending) {
      pending = [];
      this.pendingNormalizations.set(op, pending);
      if (!this.finishSubscribed) {
        this.finishSubscribed = true;
        subscribeTileDropFinish(this.options.dnd, (finishedOp) => {
          this.flushNormalizations(finishedOp);
        });
      }
    }
    pending.push(normalize);
  }

  protected flushNormalizations(op: TileOperation) {
    const pending = this.pendingNormalizations.get(op);
    if (!pending) {
      return;
    }
    this.pendingNormalizations.delete(op);
    for (const normalize of pending) {
      normalize();
    }
  }

  protected hasSameChildren(tile: Tile, children: readonly Tile[]) {
    if (tile.children.length !== children.length) {
      return false;
    }
    for (let i = 0; i < children.length; i++) {
      if (tile.children[i] !== children[i]) {
        return false;
      }
    }
    return true;
  }

  protected isTileAttached(tile: Tile) {
    let current = tile;
    while (true) {
      const parent = this.parents.get(current);
      if (!parent) {
        return this.replacers.has(current);
      }
      if (!parent.children.includes(current)) {
        return false;
      }
      current = parent;
    }
  }

  protected setChild(tile: Tile, parent: Tile) {
    this.replacers.delete(tile);
    this.parents.set(tile, parent);
  }

  protected setRoot(tile: Tile, replacer: (tile: Tile) => void) {
    this.parents.delete(tile);
    this.replacers.set(tile, replacer);
  }

  protected adoptChildren(tile: Tile) {
    for (const child of tile.children) {
      this.setChild(child, tile);
      this.adoptChildren(child);
    }
  }

  /** Original child index removed from its parent for this operation. */
  getTileDragSourceIndex(op: TileOperation): number | undefined {
    return this.dragSourceIndices.get(op);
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
  ): () => void {
    if (DEV && this.registrationTokens.has(tile)) {
      throw new Error(
        `Tile "${tile.id}" is mounted more than once in this TilerContext`
      );
    }
    const token = {};
    this.registrationTokens.set(tile, token);
    this.tiles.set(tile.id, tile);
    this.depths.set(tile, depth);
    if (typeof parent === 'function') {
      this.parents.delete(tile);
      this.replacers.set(tile, parent);
    } else {
      this.replacers.delete(tile);
      this.parents.set(tile, parent);
    }
    return () => {
      if (this.registrationTokens.get(tile) !== token) {
        return;
      }
      this.registrationTokens.delete(tile);
      if (this.tiles.get(tile.id) === tile) {
        this.tiles.delete(tile.id);
      }
      this.depths.delete(tile);
      this.parents.delete(tile);
      this.replacers.delete(tile);
    };
  }

  getTileById(tileId: string) {
    return this.tiles.get(tileId);
  }

  getTileParent(tile: Tile): Tile | undefined {
    return this.parents.get(tile);
  }

  /**
   * Depth of a tile in the layout tree (root tiles are depth `0`).
   * Populated by `TileInstance`, which passes `depth` down the tree.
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
    if (this.sourceRemovalDepth > 0 && this.activeSourceRemovalOp) {
      const children = tile.children.slice();
      this.deferNormalization(this.activeSourceRemovalOp, () => {
        if (this.isTileAttached(tile) && this.hasSameChildren(tile, children)) {
          this.replace(tile, replace);
        }
      });
      return;
    }
    const parent = this.parents.get(tile);
    if (parent) {
      const index = parent.children.indexOf(tile);
      if (index < 0) {
        throw new Error(`Invalid parent for "${tile.id}" tile`);
      }
      parent.children[index] = replace;
      this.parents.delete(tile);
      this.replacers.delete(tile);
      this.setChild(replace, parent);
      this.adoptChildren(replace);
      return;
    }
    const replacer = this.replacers.get(tile);
    if (!replacer) {
      throw new Error(`Unregistered tile: "${tile.id}"`);
    }
    replacer(replace);
    this.parents.delete(tile);
    this.replacers.delete(tile);
    this.setRoot(replace, replacer);
    this.adoptChildren(replace);
  }

  replaceTile(tileId: string, replace: Tile) {
    this.replace(this.getTileByIdOrThrow(tileId), replace);
  }

  insertInto<T extends TileType>(
    tile: Tiles[T],
    index: number,
    data: TileInsertData<T>
  ) {
    const previous = tile.children.slice();
    this.definitions[tile.type].onInsert(
      this,
      tile as never,
      index,
      data as never
    );
    for (const old of previous) {
      if (!tile.children.includes(old) && this.parents.get(old) === tile) {
        this.parents.delete(old);
      }
    }
    this.adoptChildren(tile as never);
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
    const child = tile.children[index];
    this.definitions[tile.type].onRemoveChild(this, tile as never, index);
    if (child !== undefined && this.parents.get(child) === tile) {
      this.parents.delete(child);
    }
  }

  removeChildFromTile(tileId: string, index: number) {
    this.removeChildFrom(this.getTileByIdOrThrow(tileId), index);
  }

  remove(tile: Tile) {
    if (this.sourceRemovalDepth > 0 && this.activeSourceRemovalOp) {
      const children = tile.children.slice();
      this.deferNormalization(this.activeSourceRemovalOp, () => {
        if (this.isTileAttached(tile) && this.hasSameChildren(tile, children)) {
          this.remove(tile);
        }
      });
      return;
    }
    const parent = this.parents.get(tile);
    if (parent === undefined) {
      this.definitions[tile.type].onClear(this, tile as never);
      return;
    }
    const index = parent.children.indexOf(tile);
    if (index < 0) {
      throw new Error(`Invalid parent for "${tile.id}" tile`);
    }
    this.removeChildFrom(parent, index);
    this.parents.delete(tile);
    this.replacers.delete(tile);
  }

  removeTile(tileId: string) {
    this.remove(this.getTileByIdOrThrow(tileId));
  }

  protected getTileByIdOrThrow(tileId: string) {
    const tile = this.getTileById(tileId);
    if (tile === undefined) {
      throw new Error(`Unable to find tile with "${tileId}" id`);
    }
    return tile;
  }
}
