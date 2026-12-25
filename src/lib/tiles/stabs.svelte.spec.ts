import { describe, expect, test } from 'vitest';

import type { TileDefinitions, TilerContext } from '../context.js';
import type { TileDnd } from '../dnd/index.js';
import type { Tile } from '../model.js';
import type * as Leaf from './leaf.svelte';
import type * as STabs from './stabs.svelte';
import { onClear, onInsert, onRemoveChild } from './stabs.svelte';

function leaf(name: string): Leaf.Tile {
  return {
    id: name,
    type: 'leaf',
    name,
    children: [],
  };
}

function stabs(tabs: [string, Tile][], selectedTab = 0): STabs.Tile {
  return {
    id: 'stabs',
    type: 'stabs',
    titles: tabs.map(([title]) => title),
    children: tabs.map(([, child]) => child),
    bar: 'bar',
    selectedTab,
  };
}

const ctx = {} as TilerContext<TileDefinitions, TileDnd>;

describe('stabs tile hooks', () => {
  test('adjusts selectedTab when removing and inserting tabs', () => {
    const tile = stabs(
      [
        ['A', leaf('a')],
        ['B', leaf('b')],
        ['C', leaf('c')],
      ],
      2
    );

    onRemoveChild(ctx, tile, 0);
    expect(tile.titles).toEqual(['B', 'C']);
    expect(tile.selectedTab).toBe(1);

    onRemoveChild(ctx, tile, 1);
    expect(tile.titles).toEqual(['B']);
    expect(tile.selectedTab).toBe(0);

    onInsert(ctx, tile, 1, {
      id: 'inserted',
      type: 'stabs',
      titles: ['D'],
      children: [leaf('d')],
    });
    expect(tile.titles).toEqual(['B', 'D']);
    expect(tile.selectedTab).toBe(1);
  });

  test('delegates to the context when its last remaining tab is removed', () => {
    const tile = stabs([['Only', leaf('only')]], 0);
    let removed: STabs.Tile | undefined;
    const removeCtx = {
      remove(value: STabs.Tile) {
        removed = value;
      },
    } as unknown as TilerContext<TileDefinitions, TileDnd>;

    onRemoveChild(removeCtx, tile, 0);

    expect(removed).toBe(tile);
    expect(tile.children).toEqual([]);
    expect(tile.titles).toEqual([]);
    expect(tile.selectedTab).toBe(-1);
  });

  test('clears a root tile via onClear', () => {
    const tile = stabs([['Only', leaf('only')]], 0);

    onClear(ctx, tile);

    expect(tile.children).toEqual([]);
    expect(tile.titles).toEqual([]);
    expect(tile.selectedTab).toBe(-1);
  });
});
