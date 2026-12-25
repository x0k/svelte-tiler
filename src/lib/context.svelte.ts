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

/**
 * Tile hooks are typed against the broad context so tile modules do not
 * depend on an app's definitions.
 */
export interface TileDefinition<T extends Tile> {
  readonly TILE_TYPE: T['type'];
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

export type TileDefinitions = readonly TileDefinition<any>[];

type IsAny<T> = 0 extends 1 & T ? true : false;

type AsTile<T> = IsAny<T> extends true ? Tile : T extends Tile ? T : never;

export type TileOfDefinition<Def> = Def extends {
  onInsert: (ctx: any, tile: infer T, index: number, data: any) => any;
}
  ? AsTile<T>
  : Tile;

export type TileUnion<Definitions extends TileDefinitions> = TileOfDefinition<
  Definitions[number]
>;

export type TileTypes<Definitions extends TileDefinitions> =
  TileUnion<Definitions>['type'];

export type TileOfType<
  Definitions extends TileDefinitions,
  Type extends TileTypes<Definitions>,
> =
  string extends TileTypes<Definitions>
    ? Tile
    : Extract<TileUnion<Definitions>, { type: Type }>;

export const [getTilerContext, setTilerContext] =
  createContext<TilerContext<TileDefinitions, TileDnd>>();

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

type TileLink<Parent> =
  | { kind: 'parent'; parent: Parent }
  | { kind: 'replacer'; replacer: (tile: Tile) => void };

interface TileState<Parent> {
  link?: TileLink<Parent>;
  depth?: number;
  token?: object;
}

interface OperationState {
  sourceRemoved?: boolean;
  sourceIndex?: number;
  normalizations?: Array<() => void>;
}

export class TilerContext<
  Definitions extends TileDefinitions,
  DndType extends TileDnd,
> {
  /** Mounted tiles, keyed by id for lookup. */
  protected tiles = new SvelteMap<string, TileUnion<Definitions>>();
  /** Per-tile tree links, mount depth, and registration identity. */
  protected tileStates = new WeakMap<Tile, TileState<TileUnion<Definitions>>>();
  protected dragSourceInfos = new WeakMap<TileDraggable, TileDragSourceInfo>();
  protected dropTargetInfos = new WeakMap<TileDroppable, TileDropTargetInfo>();
  /** Per-operation source removal and deferred normalization state. */
  protected operationStates = new WeakMap<TileOperation, OperationState>();
  protected definitions: Definitions;
  protected definitionsByType: Map<string, TileDefinition<any>>;
  readonly dnd: DndType;
  protected activeSourceRemovalOp: TileOperation | undefined;
  protected sourceRemovalDepth = 0;
  protected finishSubscribed = false;

  constructor(options: TilerContextOptions<Definitions, DndType>) {
    this.definitions = $derived(options.definitions);
    this.definitionsByType = $derived.by(() => {
      const definitions = new Map<string, TileDefinition<any>>();
      for (const definition of this.definitions) {
        if (!definitions.has(definition.TILE_TYPE)) {
          definitions.set(definition.TILE_TYPE, definition);
        }
      }
      return definitions;
    });
    this.dnd = $derived(options.dnd);
  }

  protected getDefinition(type: string): TileDefinition<any> {
    const definition = this.definitionsByType.get(type);
    if (definition === undefined) {
      throw new Error(`Tile definition not found: "${type}"`);
    }
    return definition;
  }

  protected getTileState(tile: Tile): TileState<TileUnion<Definitions>> {
    let state = this.tileStates.get(tile);
    if (state === undefined) {
      state = {};
      this.tileStates.set(tile, state);
    }
    return state;
  }

  protected clearTileLink(tile: Tile) {
    const state = this.tileStates.get(tile);
    if (state !== undefined) {
      state.link = undefined;
    }
  }

  protected getOperationState(op: TileOperation): OperationState {
    let state = this.operationStates.get(op);
    if (state === undefined) {
      state = {};
      this.operationStates.set(op, state);
    }
    return state;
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
    const state = this.getOperationState(op);
    if (state.sourceRemoved) {
      return;
    }
    state.sourceRemoved = true;
    const parent = this.getTileById(info.parentTileId);
    if (!parent) {
      return;
    }
    const index = parent.children.findIndex((c) => c.id === info.childId);
    if (index >= 0) {
      state.sourceIndex = index;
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
    const state = this.getOperationState(op);
    let pending = state.normalizations;
    if (!pending) {
      pending = [];
      state.normalizations = pending;
      if (!this.finishSubscribed) {
        this.finishSubscribed = true;
        subscribeTileDropFinish(this.dnd, (finishedOp) => {
          this.flushNormalizations(finishedOp);
        });
      }
    }
    pending.push(normalize);
  }

  protected flushNormalizations(op: TileOperation) {
    const state = this.operationStates.get(op);
    if (state === undefined || !state.normalizations) {
      return;
    }
    const pending = state.normalizations;
    state.normalizations = undefined;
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
      const link = this.tileStates.get(current)?.link;
      if (!link) {
        return false;
      }
      if (link.kind === 'replacer') {
        return true;
      }
      if (!link.parent.children.includes(current)) {
        return false;
      }
      current = link.parent;
    }
  }

  protected setChild(tile: Tile, parent: TileUnion<Definitions>) {
    this.getTileState(tile).link = { kind: 'parent', parent };
  }

  protected setRoot(
    tile: TileUnion<Definitions>,
    replacer: (tile: Tile) => void
  ) {
    this.getTileState(tile).link = { kind: 'replacer', replacer };
  }

  protected isDefinedTile(tile: Tile): tile is TileUnion<Definitions> {
    return this.definitionsByType.has(tile.type);
  }

  protected adoptChildren(tile: Tile) {
    if (!this.isDefinedTile(tile)) {
      throw new Error(`Tile definition not found: "${tile.type}"`);
    }
    for (const child of tile.children) {
      this.setChild(child, tile);
      this.adoptChildren(child);
    }
  }

  /** Original child index removed from its parent for this operation. */
  getTileDragSourceIndex(op: TileOperation): number | undefined {
    return this.operationStates.get(op)?.sourceIndex;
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
    tile: TileUnion<Definitions>,
    parent: TileUnion<Definitions> | ((tile: Tile) => void),
    depth: number
  ): () => void {
    const state = this.getTileState(tile);
    if (DEV && state.token !== undefined) {
      throw new Error(
        `Tile "${tile.id}" is mounted more than once in this TilerContext`
      );
    }
    const token = {};
    state.token = token;
    state.depth = depth;
    state.link =
      typeof parent === 'function'
        ? { kind: 'replacer', replacer: parent }
        : { kind: 'parent', parent };
    this.tiles.set(tile.id, tile);
    return () => {
      if (this.tileStates.get(tile)?.token !== token) {
        return;
      }
      this.tileStates.delete(tile);
      if (this.tiles.get(tile.id) === tile) {
        this.tiles.delete(tile.id);
      }
    };
  }

  getTileById(tileId: string): TileUnion<Definitions> | undefined {
    return this.tiles.get(tileId);
  }

  getTileParent(tile: Tile): TileUnion<Definitions> | undefined {
    const link = this.tileStates.get(tile)?.link;
    return link?.kind === 'parent' ? link.parent : undefined;
  }

  /**
   * Depth of a tile in the layout tree (root tiles are depth `0`).
   * Populated by `TileInstance`, which passes `depth` down the tree.
   */
  getTileDepth(tileId: string): number {
    const tile = this.getTileByIdOrThrow(tileId);
    const depth = this.tileStates.get(tile)?.depth;
    if (depth === undefined) {
      throw new Error(`Tile "${tileId}" is not registered with a depth`);
    }
    return depth;
  }

  getTileComponent(tile: Tile): TileComponent<Tile> {
    return this.getDefinition(tile.type).default;
  }

  replace(tile: Tile, replace: TileUnion<Definitions>) {
    if (this.sourceRemovalDepth > 0 && this.activeSourceRemovalOp) {
      const children = tile.children.slice();
      this.deferNormalization(this.activeSourceRemovalOp, () => {
        if (this.isTileAttached(tile) && this.hasSameChildren(tile, children)) {
          this.replace(tile, replace);
        }
      });
      return;
    }
    const link = this.tileStates.get(tile)?.link;
    if (link?.kind === 'parent') {
      const parent = link.parent;
      const index = parent.children.indexOf(tile);
      if (index < 0) {
        throw new Error(`Invalid parent for "${tile.id}" tile`);
      }
      parent.children[index] = replace;
      this.clearTileLink(tile);
      this.setChild(replace, parent);
      this.adoptChildren(replace);
      return;
    }
    const replacer = link?.kind === 'replacer' ? link.replacer : undefined;
    if (!replacer) {
      throw new Error(`Unregistered tile: "${tile.id}"`);
    }
    replacer(replace);
    this.clearTileLink(tile);
    this.setRoot(replace, replacer);
    this.adoptChildren(replace);
  }

  replaceTile(tileId: string, replace: TileUnion<Definitions>) {
    this.replace(this.getTileByIdOrThrow(tileId), replace);
  }

  insertInto<T extends Tile>(tile: T, index: number, data: TileInsertData<T>) {
    const previous = tile.children.slice();
    this.getDefinition(tile.type).onInsert(this, tile, index, data);
    for (const old of previous) {
      if (!tile.children.includes(old)) {
        const link = this.tileStates.get(old)?.link;
        if (link?.kind === 'parent' && Object.is(link.parent, tile)) {
          this.clearTileLink(old);
        }
      }
    }
    this.adoptChildren(tile);
  }

  protected isTileOfType<K extends TileTypes<Definitions>>(
    tile: TileUnion<Definitions>,
    type: K
  ): tile is TileUnion<Definitions> & TileOfType<Definitions, K> {
    return tile.type === type;
  }

  insertIntoTile<K extends TileTypes<Definitions>>(
    tileId: string,
    type: K,
    index: number,
    data: TileInsertData<TileOfType<Definitions, K>>
  ) {
    const tile = this.getTileByIdOrThrow(tileId);
    if (!this.isTileOfType(tile, type)) {
      throw new Error(
        `Tile "${tileId}" does not match expected type "${type}"`
      );
    }
    this.insertInto(tile, index, data);
  }

  removeChildFrom(tile: Tile, index: number) {
    const child = tile.children[index];
    this.getDefinition(tile.type).onRemoveChild(this, tile, index);
    if (child !== undefined) {
      const link = this.tileStates.get(child)?.link;
      if (link?.kind === 'parent' && link.parent === tile) {
        this.clearTileLink(child);
      }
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
    const link = this.tileStates.get(tile)?.link;
    if (link?.kind !== 'parent') {
      this.getDefinition(tile.type).onClear(this, tile);
      return;
    }
    const parent = link.parent;
    const index = parent.children.indexOf(tile);
    if (index < 0) {
      throw new Error(`Invalid parent for "${tile.id}" tile`);
    }
    this.removeChildFrom(parent, index);
    this.clearTileLink(tile);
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
