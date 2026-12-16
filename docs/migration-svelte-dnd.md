# Migrating to `@x0k/svelte-dnd`

Drag-and-drop is no longer bundled with `svelte-tiler`. It is provided by
[`@x0k/svelte-dnd`](https://github.com/x0k/svelte-dnd), which is now a **peer
dependency** — install it alongside `svelte-tiler`:

```sh
npm i svelte-tiler @x0k/svelte-dnd
```

The old `svelte-tiler/shared/dnd.svelte` module (`DndContext`, `DragSource`,
`DropTarget`, `ClonedGhost`, `SimpleAutoScroller`) has been removed, and
`dnd` is now a **required** option of `Tiler`/`TilerContext` — there is no
implicit default context. You only need this guide if you created your own
drag-and-drop context, extended `DragSource`/`DropTarget`, or used the
`shared/dnd` imports directly.

## Creating a context

Before — a sensor was built into every draggable, and plugins were classes:

```ts
import { ClonedGhost, DndContext } from 'svelte-tiler/shared/dnd.svelte';

const dnd = new DndContext({
  plugins: [
    new ClonedGhost({
      get portalTo() {
        return portalEl;
      },
    }),
  ],
});
const ctx = new TilerContext({ dnd, definitions });
```

After — the sensor is a plugin, and the platform is explicit:

```ts
import type { Tile } from 'svelte-tiler';
import { createDnd, itemType } from '@x0k/svelte-dnd';
import * as platform from '@x0k/svelte-dnd/platforms/dom';
import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
import { ghost } from '@x0k/svelte-dnd/plugins/ghost';

const dnd = createDnd({
  platform,
  itemType: itemType<Tile>(),
  plugins: [pointerSensor(), ghost({ portalTo: () => portalEl })],
});
const ctx = new TilerContext({ dnd, definitions });
```

`TilerContextOptions.dnd` now expects the opaque `Dnd<Tile>` returned by
`createDnd`. A context without `pointerSensor()` will not start drags.

## Mapping

| Before (`shared/dnd.svelte`)                              | After (`@x0k/svelte-dnd`)                                                                                                  |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `new DndContext({ plugins })`                             | `createDnd({ platform, itemType, plugins })`                                                                               |
| `new ClonedGhost({ portalTo })`                           | `ghost({ portalTo })` plugin                                                                                               |
| `new SimpleAutoScroller({ scrollables, zone, maxSpeed })` | `autoscroll({ edgeZone, maxSpeed })` plugin (scrollables are discovered from the pointer position; `maxSpeed` is now px/s) |
| `class X extends DragSource`                              | `createDraggable(dnd, { id, data, onStart, onMove, onBeforeDrop })`                                                        |
| `class X extends DropTarget`                              | `createDroppable(dnd, { id, accepts, onEnter, onMove, onLeave, onDrop })`                                                  |
| `draggable.register`                                      | `{@attach drag(entity)}`                                                                                                   |
| `draggable.registerHandle`                                | `{@attach dragHandle(entity)}`                                                                                             |
| `draggable.isDragged` / `droppable.isOver`                | `isDragged(entity)` / `isOver(entity)`                                                                                     |
| `draggable.element` / `.data`                             | `elementOf(entity)` / `payloadOf(entity)`                                                                                  |
| `ctx.dnd.targetId`, `ctx.dnd.droppables`                  | `operation(dnd)`, `targetOf(op)`, `targetIdOf(op)`, `droppables(dnd)`                                                      |
| `TileDragSource` / `TileDropTarget`                       | `createTileDraggable` / `createTileDroppable` from `svelte-tiler`                                                          |

Hooks receive a single context object instead of positional arguments:
`onDrop({ data, draggable, droppable, op })`,
`onMove({ draggable, op, event })`, and so on. `event` is the native event
(`PointerEvent` on the DOM platform) when one exists.

## Draggable data

Old `DragSource` payloads were snapshotted (`$state.snapshot`) by the context
at drop time and handed to `onDrop` as a plain, mutable copy. The new engine
delivers the **live payload as a read-only view** (`DeepReadonly<T>`):

- If a handler needs a detached, mutable copy (the bundled `tabs` tile does,
  before inserting the dragged tile into the layout), snapshot it explicitly:
  `const tile = $state.snapshot(data)`.
- `accepts` predicates narrow with `payloadOf(draggable)` instead of
  `draggable.data`.
- `data` is a lazy provider: `data: () => item` is read at drop time (and by
  `payloadOf`), so closures always see the current item. Cache the value
  yourself if a drag must keep carrying the payload it started with — the
  demo app's explorer nodes do this and reset the cache in `onBeforeDrop`.

## Tile drag sources and drop targets

`TileDragSource`/`TileDropTarget` are replaced by factories exported from
`svelte-tiler`. They preserve the old semantics — the dragged child is
removed from its parent tile before the target's `onDrop` runs — and record
the metadata the bundled tiles need:

```ts
import { createTileDraggable, isOwnChild } from 'svelte-tiler';

const draggable = createTileDraggable(ctx, {
  id: t.id,
  parentTileId: tile.id,
  childIndex: i,
  data: () => payload,
});
// inside a droppable: isOwnChild(draggable, tile.id), getTileDragSourceInfo(draggable)
```

## Sensor behavior differences

- Activation threshold is 4px by default, as before (`pointerSensor({ threshold })`).
- Drags no longer start from interactive elements (`button`, `input`,
  `textarea`, `select`, `a[href]`, `[contenteditable]`, …) unless the
  draggable has handles — previously only `button` was excluded. Pass
  `pointerSensor({ interactive: [...] })` to customize, or attach
  `dragHandle` to restrict activation to a grip element.
- Clicks following a completed drag are suppressed by the sensor.
- Escape and `contextmenu` cancel the drag, as before.

## Disposal

Contexts created with `createDnd` own their plugin subscriptions; release
them with `dnd[Symbol.dispose]()` when the owner goes away. (The `split`
tile's private resizer context is managed by the tile itself.)
