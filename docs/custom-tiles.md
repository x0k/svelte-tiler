# Custom tiles

A custom tile is a single `.svelte` file that exports its concrete `Tile` interface, `TILE_TYPE`, component, and lifecycle hooks. Import the concrete type from the module wherever you need it.

Upgrading from `TileRegistry` or `Tiles`? See the [tile type migration guide](./migration-types.md).

## Tile type

Define and export an interface extending `TileBase`. Both generics are required: the first is the tile's `type` discriminator, and the second lists properties (besides `children`) that are required when inserting into this tile. Pass `never` when there are no extra required properties. `InsertKeys` is a type-level marker used to derive `TileInsertData<MyTile>` and does not add runtime fields.

```svelte
<script lang="ts" module>
  import type {
    Tile,
    TileBase,
    TileDefinitions,
    TileDnd,
    TileInsertData,
    TileProps,
    TilerContext,
  } from 'svelte-tiler';

  export const TILE_TYPE = 'myTile' as const;

  export interface MyTile extends TileBase<typeof TILE_TYPE, 'titles'> {
    titles: string[];
  }

  export type MyInsertData = TileInsertData<MyTile>;

  export function create(titles: string[], children: Tile[]): MyTile {
    return {
      id: crypto.randomUUID(),
      type: TILE_TYPE,
      titles,
      children,
    };
  }

  export function onInsert(
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: MyTile,
    index: number,
    data: MyInsertData
  ) {
    // Insert data.titles and data.children at index.
  }

  export function onRemoveChild(
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: MyTile,
    index: number
  ) {
    // Remove the child at index.
  }

  export function onClear(
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: MyTile
  ) {
    // Reset the tile when it cannot be removed.
  }
</script>

<script lang="ts">
  let { tile, parent, child }: TileProps<MyTile> = $props();
</script>
```

`TileInsertData<MyTile>` requires `children` and `titles`; the remaining tile properties are optional. Use `insertWithDeduplication(tile, index, arrays)` to keep the tile's array properties in sync; it infers the supported arrays from `tile`.

- Use only serializable values if you want the entire layout to be serializable.
  For non-serializable values, define a serializable key that can be used to retrieve the value from context.
- It is recommended to use a prefix for custom tiles to avoid conflicts with tiles that may be added in the future.
- Import concrete tile types from their modules when needed, for example:

```ts
import type * as Leaf from 'svelte-tiler/tiles/leaf.svelte';

type ConcreteLeaf = Leaf.Tile;
```

## Hooks

In the module script, export those functions:

- `onInsert`
- `onRemoveChild`
- `onClear`

Type each hook's `tile` parameter with your concrete tile interface, and `ctx` with the broad `TilerContext<TileDefinitions, TileDnd>`. Export `create` and `TILE_TYPE` (a string literal) so helpers such as `createTileTypeGuard` can infer the tile shape and discriminator from the module. Add the module to the definitions list passed to `Tiler` or `TilerContext`, for example `definitions={[Leaf, myTile]}`.

## Props

Use the appropriate `TileProps<MyTile>` typing to receive correctly typed props.

```ts
let { tile, parent, child }: TileProps<MyTile> = $props();
```

- `tile` is not bindable. Tile components are keyed by their `Tile` object
  identity, so replacing a tile mounts a new component instance and disposes
  the previous one. Mutate `tile` or use `TilerContext` methods instead.
- `parent` is the parent tile, or `undefined` for the root tile.
- `child` renders a child tile and receives the child `Tile`, not an index:
  `{@render child(tile.children[i])}`.

## Shared

If needed, reuse code from the `shared` modules.

Drag-and-drop is provided by [`@x0k/svelte-dnd`](https://github.com/x0k/svelte-dnd): entities are created with `createDraggable`/`createDroppable` on the context's `dnd` (`ctx.dnd`), bound with the `drag`/`drop`/`dragHandle` attachments, and inspected with helpers such as `isDragged`/`isOver`/`payloadOf`.

```ts
import type { Draggable } from '@x0k/svelte-dnd';
```

For tile drag sources that should remove the dragged child from its parent on drop, use `createTileDraggable`; `createTileDroppable` records target ownership via `getOwnerTileId` for depth-aware targeting. Removing the dragged child is immediate, while structural normalization (for example clearing an emptied container or collapsing a split) runs when the drag operation finishes. Use `ctx.getTileDragSourceInfo(draggable)` to read the dragged child's `{ parentTileId, childId }`.

For userland grid or custom drop behavior, use the headless `DropOverlay` component (`svelte-tiler/components/drop-overlay.svelte`) or `createDropOverlay`. Its `accepts` predicate receives only the dragged tile payload, while `onDrop` receives `source: TileDragSourceInfo | undefined` and `sourceIndex`. For `createDropOverlay`, pass your concrete tile type as `Accepted` and your action type as `Action`; omitting `resolve` is allowed only when `Action` is `DropParts`. The `DropOverlay` component defaults `Action` to `DropParts`.

### Sortable tile bars

`createTileSortable` builds a single-list sortable whose items are tile children. It accepts foreign tile payloads through a type guard, removes the source child once, and delegates reordering events to a `@x0k/svelte-dnd/sortable` behavior. Its `item()` method records the tile drag source and drop target info for each item, and `dragAndDrop` binds the pair to an element:

```svelte
<script lang="ts">
  import {
    createDnd,
    drop,
    itemType,
    own,
    resolveTarget,
  } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import { layoutRectOf } from '@x0k/svelte-dnd/platforms/dom/layout';
  import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import { moveBehavior } from '@x0k/svelte-dnd/sortable';
  import {
    dragAndDrop,
    createTileSortable,
    createTileTypeGuard,
    TilerContext,
    type Tile,
    type TileSortableDnd,
  } from 'svelte-tiler';

  import * as myTile from './my-tile.svelte';
  import type { MyTile } from './my-tile.svelte';

  const dnd = createDnd({
    platform: { ...platform, layoutRectOf },
    resolveTarget,
    itemType: itemType<Tile>(),
    plugins: [pointerSensor()],
  });
  const ctx = new TilerContext({
    get dnd(): TileSortableDnd {
      return dnd;
    },
    definitions: [myTile],
  });
  const isMyTile = createTileTypeGuard(myTile);

  function tabItems(tile: MyTile) {
    return tile.children.map((child, i) => ({
      id: `tab:${child.id}`,
      type: 'myTile' as const,
      titles: [tile.titles[i]],
      children: [child],
    }));
  }
</script>

{#snippet tabsBar(tile: MyTile)}
  {const items = $derived(tabItems(tile))}
  {const sortable = own(
    ctx.dnd,
    createTileSortable(ctx, {
      tile,
      items,
      accepts: isMyTile,
      behavior: moveBehavior({
        live: false,
        onMove({ item, from, to }) {
          if (from) ctx.removeChildFrom(tile, from.index);
          if (to) ctx.insertInto(tile, to.index, item);
        },
      }),
    })
  )}
  {#each items as item, i (item.id)}
    {const entities = $derived(sortable.item(item))}
    <div {@attach dragAndDrop(entities)}>
      {tile.titles[i]}
    </div>
  {/each}
  <div {@attach drop(sortable.gap('', items.length))} />
{/snippet}
```

Requirements and lifecycle:

- The DnD platform used by `createTileSortable` must provide `layoutRectOf` (add `layoutRectOf` from `@x0k/svelte-dnd/platforms/dom/layout` to the platform passed to `createDnd`). A sortable context's `dnd` type must be `TileSortableDnd` (for example by typing a lazy getter as `get dnd(): TileSortableDnd`); a plain `TileDnd` context is rejected at compile time. The `SortableList` component requires that context through its `ctx` prop.
- Call `createTileSortable` during Svelte component, snippet, or block initialization. It returns an unowned sortable: dispose it with `using` or register it with `own(ctx.dnd, sortable)` as shown above.
- `createTileTypeGuard(module)` infers the concrete tile type from the module's `create` return type and checks the module's `TILE_TYPE` discriminator; validate any additional fields in `accepts` if foreign payloads can be untrusted.
- `createTileSortable` registers each item's tile drag source and drop target metadata; attach the returned entity pair with `dragAndDrop`.
