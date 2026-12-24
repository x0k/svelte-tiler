# Custom tiles

To create a custom tile, a single `.svelte` file is sufficient.

## Registration

In the `<script module>` section, register your tile by augmenting the `TileRegistry` interface.

```ts
declare module 'svelte-tiler' {
  interface TileRegistry {
    myTile: {
      // tile additional props
    };
  }
}
```

- Use only serializable values if you want the entire layout to be serializable.
  For non-serializable values, define a serializable key that can be used to retrieve the value from context.
- It is recommended to use a prefix for custom tiles to avoid conflicts with tiles that may be added in the future.
- If any properties other than `children` are required to implement the insert operation for your tile, specify them in `TileInsertRequirements`. Example:

```ts
declare module 'svelte-tiler' {
  interface TileInsertRequirements {
    tabs: 'titles';
  }
}
```

## Hooks

In the same section, export those functions:

- `onInsert`
- `onRemoveChild`
- `onClear`

## Props

Use the appropriate `TileProps<'myTile'>` typing to receive correctly typed props.

```ts
let { tile, parent, child }: TileProps<'myTile'> = $props();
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

For userland grid or custom drop behavior, use the headless `DropOverlay` component (`svelte-tiler/components/drop-overlay.svelte`) or `createDropOverlay`. Its `accepts` predicate receives only the dragged tile payload, while `onDrop` receives `source: TileDragSourceInfo | undefined` and `sourceIndex`.

### Sortable tile bars

`createTileSortable` builds a single-list sortable whose items are tile children. It accepts foreign tile payloads through a type guard, removes the source child once, and delegates reordering events to a `@x0k/svelte-dnd/sortable` behavior. Its `item()` method records the tile drag source and drop target info for each item, and `dragAndDrop` binds the pair to an element:

```svelte
<script lang="ts">
  import { drop, own } from '@x0k/svelte-dnd';
  import { layoutRectOf } from '@x0k/svelte-dnd/platforms/dom/layout';
  import { moveBehavior } from '@x0k/svelte-dnd/sortable';
  import {
    dragAndDrop,
    createTileSortable,
    createTileTypeGuard,
    getTilerContext,
    type Tiles,
  } from 'svelte-tiler';

  const ctx = getTilerContext();
  const isMyTile = createTileTypeGuard('myTile');

  function tabItems(tile: Tiles['myTile']) {
    return tile.children.map((child, i) => ({
      id: `tab:${child.id}`,
      type: 'myTile' as const,
      titles: [tile.titles[i]],
      children: [child],
    }));
  }
</script>

{#snippet tabsBar(tile: Tiles['myTile'])}
  {const items = $derived(tabItems(tile))}
  {const sortable = own(
    ctx.dnd,
    createTileSortable(ctx, {
      getTile: () => tile,
      items: () => items,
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

- The DnD platform used by `createTileSortable` must provide `layoutRectOf` (add `layoutRectOf` from `@x0k/svelte-dnd/platforms/dom/layout` to the platform passed to `createDnd`).
- Call `createTileSortable` during Svelte component, snippet, or block initialization. It returns an unowned sortable: dispose it with `using` or register it with `own(ctx.dnd, sortable)` as shown above.
- `createTileTypeGuard(type)` checks the tile discriminator; validate any additional fields in `accepts` if foreign payloads can be untrusted.
- `createTileSortable` registers each item's tile drag source and drop target metadata; attach the returned entity pair with `dragAndDrop`.
