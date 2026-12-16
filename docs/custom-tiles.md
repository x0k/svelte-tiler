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
let { tile = $bindable(), child }: TileProps<'myTile'> = $props();
```

## Shared

If needed, reuse code from the `shared` modules.

Drag-and-drop is provided by [`@x0k/svelte-dnd`](https://github.com/x0k/svelte-dnd): entities are created with `createDraggable`/`createDroppable` on the context's `dnd` (`ctx.dnd`), bound with the `drag`/`drop`/`dragHandle` attachments, and inspected with helpers such as `isDragged`/`isOver`/`payloadOf`.

```ts
import type { Draggable } from '@x0k/svelte-dnd';
```

For tile drag sources that should remove the dragged child from its parent on drop, use `createTileDraggable` (and `createTileDroppable` for drop targets) from `svelte-tiler`.
