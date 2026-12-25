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
import type { Tile, TileComponent, TileInsertData } from './model.js';

export interface TileDefinition<T extends Tile> {
  default: TileComponent<T>;
  onRemoveChild: (
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: T,
    index: number
  ) => void;
  onInsert: (
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: T,
    index: number,
    data: TileInsertData<T>
  ) => void;
  onClear: (ctx: TilerContext<TileDefinitions, TileDnd>, tile: T) => void;
}

export type TileDefinitions = Record<string, TileDefinition<any>>;

type IsAny<T> = 0 extends 1 & T ? true : false;

type AsTile<T> = IsAny<T> extends true ? Tile : T extends Tile ? T : never;

export type TileOfDefinition<Def> = Def extends {
  onInsert: (ctx: any, tile: infer T, index: number, data: any) => any;
}
  ? AsTile<T>
  : Tile;

export type TileUnion<Definitions extends TileDefinitions> = {
  [K in keyof Definitions]: TileOfDefinition<Definitions[K]>;
}[keyof Definitions];

const [getRawTilerContext, setRawTilerContext] =
  createContext<TilerContext<any, any>>();

export function getTilerContext<
  Definitions extends TileDefinitions,
  DndType extends TileDnd,
>(): TilerContext<Definitions, DndType> {
  return getRawTilerContext() as TilerContext<Definitions, DndType>;
}

export function setTilerContext<
  Definitions extends TileDefinitions,
  DndType extends TileDnd,
>(context: TilerContext<Definitions, DndType>) {
  setRawTilerContext(context);
}

export interface TilerContextOptions<
  Definitions extends TileDefinitions,
  DndType extends TileDnd,
> {
  definitions: Definitions;
  /**
   * Drag-and-drop context (from `@x0k/svelte-dnd`), created via `createDnd`
   * with the DOM platform and the plugins you need (at minimum
   * `pointerSensor()` for drags to work).
   */
  dnd: DndType;
}

export class TilerContext<
  Definitions extends TileDefinitions,
  DndType extends TileDnd,
> {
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

  constructor(
    protected readonly options: TilerContextOptions<Definitions, DndType>
  ) {}

  protected get definitions(): Definitions {
    return this.options.definitions;
  }

  /**
   * Tile hooks are typed against the broad context so tile modules do not
   * depend on an app's definitions map. This is the same runtime context
   * widened to the hook-facing context type.
   */
  protected get hookContext(): TilerContext<TileDefinitions, TileDnd> {
    return this as unknown as TilerContext<TileDefinitions, TileDnd>;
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

  getTileById(tileId: string): TileUnion<Definitions> | undefined {
    return this.tiles.get(tileId) as TileUnion<Definitions> | undefined;
  }

  getTileParent(tile: Tile): TileUnion<Definitions> | undefined {
    return this.parents.get(tile) as TileUnion<Definitions> | undefined;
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

  getTileComponent(tile: Tile): TileComponent<Tile> {
    const definition = this.definitions[
      tile.type as keyof Definitions
    ] as TileDefinition<any>;
    return definition.default;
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

  insertInto<T extends Tile>(tile: T, index: number, data: TileInsertData<T>) {
    const previous = tile.children.slice();
    const definition = this.definitions[
      tile.type as keyof Definitions
    ] as TileDefinition<any>;
    definition.onInsert(this.hookContext, tile, index, data);
    for (const old of previous) {
      if (!tile.children.includes(old) && this.parents.get(old) === tile) {
        this.parents.delete(old);
      }
    }
    this.adoptChildren(tile);
  }

  insertIntoTile<K extends keyof Definitions>(
    tileId: string,
    type: K,
    index: number,
    data: TileInsertData<TileOfDefinition<Definitions[K]>>
  ) {
    const tile = this.getTileByIdOrThrow(tileId);
    if (tile.type !== type) {
      throw new Error(
        `Tile type mismatch: expected "${String(type)}", but got "${tile.type}"`
      );
    }
    const tileOfType = tile as TileOfDefinition<Definitions[K]>;
    this.insertInto(tileOfType, index, data);
  }

  removeChildFrom(tile: Tile, index: number) {
    const child = tile.children[index];
    const definition = this.definitions[
      tile.type as keyof Definitions
    ] as TileDefinition<any>;
    definition.onRemoveChild(this.hookContext, tile, index);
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
      const definition = this.definitions[
        tile.type as keyof Definitions
      ] as TileDefinition<any>;
      definition.onClear(this.hookContext, tile);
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
