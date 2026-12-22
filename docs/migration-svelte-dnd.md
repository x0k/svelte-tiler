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

After — the sensor, clone preparation and targeting are explicit:

```ts
import type { Tile } from 'svelte-tiler';
import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
import * as platform from '@x0k/svelte-dnd/platforms/dom';
import { prepareGhostClone } from '@x0k/svelte-dnd/platforms/dom/ghost';
import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
import { ghost } from '@x0k/svelte-dnd/plugins/ghost';

let portalEl: HTMLDivElement | undefined;
const dndPlatform = {
  ...platform,
  prepareGhostClone,
  rootElement: () => {
    if (!portalEl) {
      throw new Error('Portal element is not mounted');
    }
    return portalEl;
  },
};

const dnd = createDnd({
  platform: dndPlatform,
  resolveTarget,
  itemType: itemType<Tile>(),
  plugins: [pointerSensor(), ghost()],
});
const ctx = new TilerContext({ dnd, definitions });
```

`TilerContextOptions.dnd` expects the opaque `Dnd` returned by `createDnd`. A
context without `pointerSensor()` will not start drags.

- `resolveTarget` is a required `createDnd` option. Pass the default
  `resolveTarget` from `@x0k/svelte-dnd`, or a custom resolver.
- `ghost()` requires `prepareGhostClone` on the platform.
- Ghost clones are appended to the platform's `rootElement()` capability
  (`document.body` in the DOM platform). Override `rootElement` on the
  platform object to portal them elsewhere, as above.

`createDnd` owns plugin subscriptions: in a Svelte component release it with
`$effect(() => () => { dnd[Symbol.dispose](); })`, or call
`dnd[Symbol.dispose]()` from your own cleanup outside a component.

## Mapping

| Before (`shared/dnd.svelte`)                              | After (`@x0k/svelte-dnd`)                                                                                                 |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| `new DndContext({ plugins })`                             | `createDnd({ platform, resolveTarget, itemType, plugins })`                                                               |
| `new ClonedGhost({ portalTo })`                           | `ghost()` plugin with `platform.prepareGhostClone` and a `platform.rootElement` override                                  |
| `new SimpleAutoScroller({ scrollables, zone, maxSpeed })` | `autoscroll({ edgeZone, maxSpeed })` plugin (scrollables are discovered from the pointer position; `maxSpeed` is in px/s) |
| `class X extends DragSource`                              | `createDraggable(dnd, { id, data, onStart, onMove, onBeforeDrop })`                                                       |
| `class X extends DropTarget`                              | `createDroppable(dnd, { id, accepts, onEnter, onMove, onLeave, onDrop })`                                                 |
| `draggable.register`                                      | `{@attach drag(entity)}`                                                                                                  |
| `draggable.registerHandle`                                | `{@attach dragHandle(entity)}`                                                                                            |
| `draggable.isDragged` / `droppable.isOver`                | `isDragged(entity)` / `isOver(entity)`                                                                                    |
| `draggable.element` / `.data`                             | `elementOf(entity)` / `payloadOf(entity)`                                                                                 |
| `ctx.dnd.targetId`, `ctx.dnd.droppables`                  | `operation(dnd)`, `targetOf(op)`, `targetIdOf(op)`, `droppables(dnd)`                                                     |
| `TileDragSource` / `TileDropTarget`                       | `createTileDraggable` / `createTileDroppable` from `svelte-tiler`                                                         |

Hooks receive a single context object instead of positional arguments:
`onDrop({ data, draggable, droppable, op })`,
`onMove({ draggable, op, event })`, and so on. `event` is the native event
(`PointerEvent` on the DOM platform) when one exists.

## Entity lifecycle

Draggables and droppables are pure descriptors:

- `createDraggable` / `createDroppable` do not register anything; return
  values do not implement `Symbol.dispose`.
- `{@attach drag(entity)}` / `{@attach drop(entity)}` own registration.
  Detaching unregisters the entity. Each node carries at most one live `drag`,
  `drop`, or `dragHandle` attachment (drag and drop may coexist).
- Create fresh descriptors where needed and attach them to nodes; only
  `createDnd` contexts are disposed.

## Draggable data

Old `DragSource` payloads were snapshotted (`$state.snapshot`) by the context
at drop time and handed to `onDrop` as a plain, mutable copy. The new engine
delivers the **live payload** returned by `data()`, passed by reference and
typed as the payload itself (not `DeepReadonly<T>` and not cloned):

- If a handler needs a detached, mutable copy, snapshot it explicitly:
  `const tile = $state.snapshot(data)`.
- `accepts` predicates narrow with `payloadOf(draggable)` instead of
  `draggable.data`.
- `data` is a lazy provider read at drop time (and by `payloadOf`), so
  closures see the current item. Cache the value yourself if a drag must keep
  the payload it started with.
- There is no flush between `onBeforeDrop` and `onDrop`. Handlers that depend
  on geometry or layout after removing the dragged child in `onBeforeDrop` must
  snapshot or recompute it from the operation.

## Tile drag sources and drop targets

`TileDragSource`/`TileDropTarget` are replaced by factories exported from
`svelte-tiler`. They preserve the old semantics — the dragged child is
removed from its parent tile before the target's `onDrop` runs — and record
the metadata the bundled tiles need:

```ts
import { createTileDraggable, createTileDroppable } from 'svelte-tiler';

const draggable = createTileDraggable(ctx, {
  id: t.id,
  parentTileId: tile.id,
  childIndex: i,
  data: () => payload,
});

const droppable = createTileDroppable(ctx, {
  id: `${tile.id}:content`,
  getTargetTileId: () => tile.id,
  onDrop({ data }) {
    // `ctx.isOwnChild(draggable, tile.id)` and
    // `ctx.getTileDragSourceInfo(draggable)` are available here too
  },
});
```

The returned entities are ordinary `@x0k/svelte-dnd` descriptors: attach
them with `drag` / `drop`. If the same component can be mounted more than once
for one tile, scope entity ids to the component instance to avoid
registrations replacing each other.

Split resizers use a separate internal DnD context (one per split component),
so plugins and listeners configured on the application `dnd` do not observe
resizer drags. This keeps resizers independent from tile drop targeting and
from ghost/autoscroll behavior; resizers still use the same pointer-sensor
defaults as the examples.

## Sensor behavior differences

- Drags do not start from nested interactive elements (`button`, `input`,
  `textarea`, `select`, `a[href]`, `[contenteditable]`, …) unless the
  draggable has handles. Attach `dragHandle` to restrict activation to a grip
  element.
- Click suppression, touch dragging and selection locking are opt-in
  strategies. Pass them to keep the old sensor behavior:

```ts
import {
  clickSuppression,
  pointerSensor,
  selectionLock,
  touchPointer,
} from '@x0k/svelte-dnd/plugins/pointer-sensor';

pointerSensor({
  clickSuppression: clickSuppression(),
  lockSelection: selectionLock(),
  touch: touchPointer(),
});
```

- Attach `drag` / `drop` / `dragHandle` to HTML elements, not SVG nodes. Pointer
  targets inside SVG map to the nearest HTML ancestor, so wrap an SVG icon in an
  HTML element and attach the handle there.

## Disposal

Contexts created with `createDnd` own their plugin subscriptions; release
them with `dnd[Symbol.dispose]()` when the owner goes away. Entities have no
disposal lifecycle — detaching `drag` / `drop` / `dragHandle` unregisters
them.
