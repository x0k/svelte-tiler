import type { Component, Snippet } from 'svelte';

declare const tileInsertKeys: unique symbol;

/**
 * Base shape every tile extends.
 *
 * `InsertKeys` lists extra keys (besides `children`) that are required when
 * inserting into this tile. It is only used at the type level to derive
 * `TileInsertData<T>`; it is not present on runtime tile objects.
 */
export interface TileBase<Type extends string, InsertKeys extends PropertyKey> {
  id: string;
  type: Type;
  children: Tile[];
  readonly [tileInsertKeys]?: InsertKeys;
}

/**
 * Common tile shape used where the concrete tile union is not known, for
 * example in isolated tile modules and drag-and-drop payloads.
 */
export interface Tile {
  id: string;
  type: string;
  children: Tile[];
  readonly [tileInsertKeys]?: PropertyKey;
}

/** Broad tile `type` discriminator; use `TileTypes<Definitions>` for registered types. */
export type TileType = Tile['type'];

type TileInsertKeysOf<T extends Tile> = T extends {
  readonly [tileInsertKeys]?: infer Keys;
}
  ? Exclude<Keys, undefined> extends infer K
    ? [PropertyKey] extends [K]
      ? never
      : K & PropertyKey
    : never
  : never;

type TileDataProps<T extends Tile> = Omit<T, typeof tileInsertKeys>;

type WithOnlyRequired<T, K extends PropertyKey> = Required<
  Pick<T, K & keyof T>
> &
  Partial<Omit<T, K & keyof T>>;

type IsAny<T> = 0 extends 1 & T ? true : false;

type TileInsertDataOf<T extends Tile> = WithOnlyRequired<
  TileDataProps<T>,
  'children' | (TileInsertKeysOf<T> & keyof T)
>;

export type TileInsertData<T extends Tile> =
  IsAny<T> extends true ? any : T extends Tile ? TileInsertDataOf<T> : never;

export type TileProps<T extends Tile> = {
  tile: T;
  parent: Tile | undefined;
  child: Snippet<[Tile]>;
};

export type TileComponent<T extends Tile> = Component<TileProps<T>>;

export type TileArrayProperties<T extends Tile> = {
  [K in keyof T as T[K] extends Array<unknown> ? K : never]: T[K];
};

export type TileArrayProperty<T extends Tile> = keyof TileArrayProperties<T>;

export interface TileModule<T extends { type: string }> {
  readonly TILE_TYPE: T['type'];
  readonly create: (...args: never[]) => T;
}

export function createTileTypeGuard<T extends { type: string }>(
  module: TileModule<T>
): (value: { type: string }) => value is T {
  return (value): value is T => value.type === module.TILE_TYPE;
}

function getArrayProperty(source: object, key: string): unknown[] {
  const value: unknown = Reflect.get(source, key);
  if (!Array.isArray(value)) {
    throw new Error(`Tile array property "${key}" must be an array`);
  }
  return value;
}

/**
 * @returns Returns the insertion position taking into account removed duplicates
 */
export function insertWithDeduplication<T extends Tile>(
  tile: T,
  i: number,
  arrays: {
    [K in Exclude<TileArrayProperty<T>, 'children'>]?: T[K];
  } & {
    children: Tile[];
  }
) {
  const newIds = new Set(arrays.children.map((c) => c.id));
  const children = tile.children;
  const length = children.length;
  let shift = 0;
  for (let read = 0; read < length; read++) {
    if (newIds.has(children[read].id) && read < i) {
      shift++;
    }
  }
  i -= shift;

  // Keep tile.children untouched while the aligned arrays are compacted.
  for (const key of Object.keys(arrays)) {
    if (key === 'children') {
      continue;
    }
    const tileArray = getArrayProperty(tile, key);
    const values = getArrayProperty(arrays, key);
    let write = 0;
    for (let read = 0; read < length; read++) {
      if (!newIds.has(children[read].id)) {
        tileArray[write++] = tileArray[read];
      }
    }
    tileArray.length = write;
    tileArray.splice(i, 0, ...values);
  }

  let write = 0;
  for (let read = 0; read < length; read++) {
    if (!newIds.has(children[read].id)) {
      children[write++] = children[read];
    }
  }
  children.length = write;
  children.splice(i, 0, ...arrays.children);
  return i;
}
