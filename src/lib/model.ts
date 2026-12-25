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

export type TileInsertData<T extends Tile> =
  IsAny<T> extends true
    ? any
    : WithOnlyRequired<
        TileDataProps<T>,
        'children' | (TileInsertKeysOf<T> & keyof T)
      >;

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
  let write = 0;
  let shift = 0;
  const c = tile.children;
  const l = c.length;
  const keys = Object.keys(arrays) as Array<
    Exclude<TileArrayProperty<T>, 'children'> | 'children'
  >;
  const tileArrays = keys.map((key) => tile[key] as unknown[]);
  for (let read = 0; read < l; read++) {
    if (!newIds.has(c[read].id)) {
      for (const arr of tileArrays) {
        arr[write] = arr[read];
      }
      write++;
    } else if (read < i) {
      shift++;
    }
  }
  i -= shift;
  for (const key of keys) {
    const tileArray = tile[key] as unknown[];
    const values = arrays[key] as unknown[];
    tileArray.length = write;
    tileArray.splice(i, 0, ...values);
  }
  return i;
}
