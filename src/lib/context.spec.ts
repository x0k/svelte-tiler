import { describe, expect, test } from 'vitest';

import { TilerContext, type TileDefinitions } from './context.svelte.js';
import type { TileDnd } from './dnd/index.js';
import type { Tile } from './model.js';
import * as Leaf from './tiles/leaf.svelte';
import * as Split from './tiles/split.svelte';
import * as STabs from './tiles/stabs.svelte';
import * as Tabs from './tiles/tabs.svelte';

function leaf(name: string): Leaf.Tile {
  return {
    id: name,
    type: 'leaf',
    name,
    children: [],
  };
}

function tabs(children: Tile[]): Tabs.Tile {
  return {
    id: 'tabs',
    type: 'tabs',
    children,
    titles: children.map((child) => child.id),
    selectedTab: 0,
    headersDirection: 'none',
    edgeRatio: 0.1,
  };
}

function split(children: Tile[]): Split.Tile {
  return {
    id: 'split',
    type: 'split',
    children,
    weights: children.map(() => 1),
    constraints: children.map(() => []),
    direction: 'row',
    gapPx: 0,
  };
}

type TestTile = Leaf.Tile | Split.Tile | STabs.Tile | Tabs.Tile;

function createOperation(): TileOperation {
  // TileOperation carries an opaque brand; context metadata only keys by object
  // identity in these tests.
  return {} as TileOperation;
}

function createContext(layout: TestTile) {
  const current: { tile: Tile } = { tile: layout };
  const finishHandlers = new Set<
    (event: { type: 'finish'; op: TileOperation }) => void
  >();
  // TileDnd is an opaque branded context; only the finish subscription is
  // needed to exercise deferred normalization.
  const dnd = {
    on(
      type: string,
      handler: (event: { type: 'finish'; op: TileOperation }) => void
    ) {
      if (type !== 'finish') {
        return () => {};
      }
      finishHandlers.add(handler);
      return () => finishHandlers.delete(handler);
    },
  } as never;
  const ctx = new TilerContext({
    dnd,
    definitions: [Leaf, Split, STabs, Tabs],
  });
  ctx.registerTile(
    layout,
    (replacement) => {
      current.tile = replacement;
    },
    0
  );
  function finish(op: TileOperation) {
    for (const handler of finishHandlers) {
      handler({ type: 'finish', op });
    }
  }
  return { ctx, current, finish };
}

type TileOperation = Parameters<
  TilerContext<TileDefinitions, TileDnd>['removeTileDragSource']
>[0];

describe('TilerContext tile registration', () => {
  test('rejects mounting the same tile more than once', () => {
    const layout = leaf('root');
    const { ctx } = createContext(layout);

    expect(() => ctx.registerTile(layout, () => {}, 0)).toThrow(
      'Tile "root" is mounted more than once in this TilerContext'
    );
  });

  test('allows re-registering a tile after its registration is disposed', () => {
    const layout = leaf('root');
    const child = leaf('child');
    const { ctx } = createContext(layout);
    const dispose = ctx.registerTile(child, layout, 1);
    dispose();

    expect(() => ctx.registerTile(child, layout, 1)).not.toThrow();
  });
});

describe('TilerContext source removal', () => {
  test('keeps a source container until a drop reinserting into it settles', async () => {
    const child = leaf('child');
    const source = tabs([child]);
    const sibling = leaf('sibling');
    const root = split([source, sibling]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(source, root, 1);
    ctx.registerTile(child, source, 2);
    ctx.registerTile(sibling, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: source.id,
      childId: child.id,
    });

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([source, sibling]);
    expect(source.children).toEqual([]);

    ctx.insertInto(source, 0, {
      titles: [child.id],
      children: [child],
    });
    finish(op);

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([source, sibling]);
    expect(source.children).toEqual([child]);
  });

  test('removes an emptied source container and collapses its split when the operation finishes', async () => {
    const child = leaf('child');
    const source = tabs([child]);
    const sibling = leaf('sibling');
    const root = split([source, sibling]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(source, root, 1);
    ctx.registerTile(child, source, 2);
    ctx.registerTile(sibling, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: source.id,
      childId: child.id,
    });

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([source, sibling]);

    finish(op);

    expect(current.tile).toBe(sibling);
  });

  test('clears an emptied root container when the operation finishes', async () => {
    const child = leaf('child');
    const root = tabs([child]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(child, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: root.id,
      childId: child.id,
    });

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([]);
    expect(root.titles).toEqual([]);
    expect(root.selectedTab).toBe(-1);

    finish(op);

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([]);
    expect(root.titles).toEqual([]);
    expect(root.selectedTab).toBe(-1);
  });

  test('can reinsert into an emptied root container before the operation finishes', async () => {
    const child = leaf('child');
    const root = tabs([child]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(child, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: root.id,
      childId: child.id,
    });
    ctx.insertInto(root, 0, {
      titles: [child.id],
      children: [child],
    });
    finish(op);

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([child]);
  });

  test('defers promoting a split child until the operation finishes and cancels it on reinsertion', async () => {
    const first = leaf('first');
    const second = leaf('second');
    const root = split([first, second]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(first, root, 1);
    ctx.registerTile(second, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: root.id,
      childId: first.id,
    });

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([second]);

    ctx.insertInto(root, 0, {
      children: [first],
      constraints: [[]],
      weights: [1],
    });
    finish(op);

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([first, second]);
  });

  test('promotes the remaining split child when the operation finishes', async () => {
    const first = leaf('first');
    const second = leaf('second');
    const root = split([first, second]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(first, root, 1);
    ctx.registerTile(second, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: root.id,
      childId: first.id,
    });
    finish(op);

    expect(current.tile).toBe(second);
  });

  test('removes an emptied root container that the target reused as a split pivot', () => {
    const child = leaf('child');
    const adjacent = leaf('adjacent');
    const root = tabs([child]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(child, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: root.id,
      childId: child.id,
    });

    const pivotSplit = split([root, adjacent]);
    ctx.replace(root, pivotSplit);
    expect(current.tile).toBe(pivotSplit);
    expect(ctx.getTileParent(root)).toBe(pivotSplit);

    finish(op);

    expect(current.tile).toBe(adjacent);
    expect(ctx.getTileParent(adjacent)).toBeUndefined();
  });

  test('removes an emptied nested container without leaving its split wrapper behind', () => {
    const child = leaf('child');
    const source = tabs([child]);
    const adjacent = leaf('adjacent');
    const sibling = leaf('sibling');
    const root = split([source, sibling]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(source, root, 1);
    ctx.registerTile(child, source, 2);
    ctx.registerTile(sibling, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: source.id,
      childId: child.id,
    });

    const nestedSplit = split([source, adjacent]);
    ctx.replace(source, nestedSplit);
    expect(root.children).toEqual([nestedSplit, sibling]);
    expect(ctx.getTileParent(source)).toBe(nestedSplit);

    finish(op);

    expect(current.tile).toBe(root);
    expect(root.children).toEqual([adjacent, sibling]);
    expect(ctx.getTileParent(adjacent)).toBe(root);
  });

  test('ignores a pending removal when the target replaced the detached root', () => {
    const child = leaf('child');
    const root = tabs([child]);
    const { ctx, current, finish } = createContext(root);
    ctx.registerTile(child, root, 1);
    const op = createOperation();

    ctx.removeTileDragSource(op, {
      parentTileId: root.id,
      childId: child.id,
    });

    const replacement = tabs([]);
    ctx.replace(root, replacement);
    finish(op);

    expect(current.tile).toBe(replacement);
    expect(ctx.getTileParent(root)).toBeUndefined();
  });
});
