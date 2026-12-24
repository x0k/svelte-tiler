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
implicit default context. You need this guide if you created your own
drag-and-drop context, extended `DragSource`/`DropTarget`, used the
`shared/dnd` imports directly, or are updating custom tile components and drop
overlays to the new APIs.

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
import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
import { prepareGhostClone } from '@x0k/svelte-dnd/platforms/dom/ghost';
import { ghost } from '@x0k/svelte-dnd/plugins/ghost';
import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
import type { Tile } from 'svelte-tiler';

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
`svelte-tiler`. They preserve the old semantics — the dragged child is removed
from its parent tile before the target's `onDrop` runs — and record the
metadata the bundled tiles need:

```ts
import { createTileDraggable, createTileDroppable } from 'svelte-tiler';

const draggable = createTileDraggable(ctx, {
  id: t.id,
  parentTileId: tile.id,
  childId: t.id,
  data: () => payload,
});

const droppable = createTileDroppable(ctx, {
  id: `${tile.id}:content`,
  getOwnerTileId: () => tile.id,
  onDrop({ draggable, op }) {
    // `source` describes the dragged child: `{ parentTileId, childId }`.
    const source = ctx.getTileDragSourceInfo(draggable);
    if (source?.parentTileId === tile.id) {
      // dropped within the same tile
    }
    // `ctx.getTileDragSourceIndex(op)` is the child's index before removal.
  },
});
```

- `createTileDroppable` accepts the same options as `createDroppable` from
  `@x0k/svelte-dnd` plus the required `getOwnerTileId`, which
  `createTileTargetResolver(ctx)` uses to rank targets by tile depth. The
  former `getTargetTileId` option has been removed.
- Removing the dragged child is immediate. Structural normalization triggered
  by `onRemoveChild` (`ctx.remove`, `ctx.replace`, such as clearing an emptied
  container or collapsing a split) is deferred until the drag operation
  finishes, after the target's `onDrop`, via `subscribeTileDropFinish`. The
  target can therefore reuse the source tile (for example as a split pivot)
  before normalization runs.
- `ctx.isOwnChild(draggable, tileId)` has been removed; compare
  `ctx.getTileDragSourceInfo(draggable)?.parentTileId === tileId` (or use
  `source?.parentTileId` from `DropOverlay`).
- `ctx.getDropOperation()` and `ctx.withDropOperation()` have been removed.
  Hooks already receive the operation; `subscribeTileDropFinish(dnd, handler)`
  lets custom logic run per operation on `finish`.

The returned entities are ordinary `@x0k/svelte-dnd` descriptors: attach
them with `drag` / `drop`. If the same component can be mounted more than once
for one tile, scope entity ids to the component instance to avoid
registrations replacing each other.

Split resizers use a separate internal DnD context (one per split component),
so plugins and listeners configured on the application `dnd` do not observe
resizer drags. This keeps resizers independent from tile drop targeting and
from ghost/autoscroll behavior; resizers still use the same pointer-sensor
defaults as the examples.

## Tile components and rendering

Tiles are rendered by object identity. `TileRenderer` keys each child by its
`Tile` object, so replacing a tile mounts a fresh component instance and
disposes the old one instead of reusing the component with a different tile.
A tile component instance owns one `Tile` for its lifetime.

`TileProps` no longer includes `index` or a bindable `tile`, and the `child`
snippet takes the child `Tile` rather than an index.

Before:

```svelte
<script lang="ts">
  let { tile = $bindable(), child }: TileProps<'tabs'> = $props();
</script>

{#each tile.children as _, i}
  {@render child(i)}
{/each}
```

After:

```svelte
<script lang="ts">
  let { tile, child }: TileProps<'tabs'> = $props();
</script>

{#each tile.children as childTile (childTile.id)}
  {@render child(childTile)}
{/each}
```

Do not bind `tile` (`bind:tile` was removed); mutate the tile object or use
`TilerContext` methods. The `leaf` snippet now receives `(tile, parent)`
instead of `(tile, index, parent)`, and the `stabs` bar snippet receives
`(tile, parent)` instead of `(tile, index, parent)`. The `tabs` header snippet
(`(props, tile, index, draggable)`) and the split resizer snippet
(`(draggable, tile, index)`) are unchanged.

`TilerContext.registerTile(tile, parent, depth)` now returns a dispose
callback. `TileInstance` calls it from an effect cleanup; custom renderers
built directly on the context must do the same. Registrations are
token-checked so late disposal cannot remove a newer tile with the same id.

## `stabs` content wrapper

`stabs` no longer has a separate `empty` option or snippet. Instead, `content`
wraps the content area and receives a `renderContent` snippet plus
`(tile, parent)`. This lets the consumer own content layout, empty state, and
drop overlay behavior while still rendering the selected tab through
`renderContent()`. The `bar` snippet no longer receives an index.

Before:

```ts
const createStabs = STabs.setup({
  bars: fromRecord({ editor: editorBar }),
  empty: fromRecord({ editor: editorEmpty }),
});
createStabs({ bar: 'editor', empty: 'editor', tabs });
```

```svelte
{#snippet editorEmpty(tile: Tiles['stabs'], index: number)}
  No tabs
{/snippet}
```

After:

```ts
const createStabs = STabs.setup({
  bars: fromRecord({ editor: editorBar }),
  content: fromRecord({ editor: editorContent }),
});
createStabs({ bar: 'editor', content: 'editor', tabs });
```

```svelte
{#snippet editorContent(
  renderContent: Snippet,
  tile: Tiles['stabs'],
  parent: Tile | undefined
)}
  {#if tile.children[tile.selectedTab]}
    {@render renderContent()}
  {:else}
    No tabs
  {/if}
{/snippet}
```

If `content` is omitted, `stabs` renders the selected child directly when
there is one.

## Drop overlays

`createDropOverlay` / `DropOverlay` keep the dragged payload as data and no
longer expose the raw `@x0k/svelte-dnd` draggable:

- `accepts` is now `(data: Tile) => data is Accepted` — a payload-only type
  guard.
- `onDrop` receives `source: TileDragSourceInfo | undefined` alongside
  `sourceIndex`, where `TileDragSourceInfo` is `{ parentTileId, childId }`.
- `resolve`/`DropResolveInput` and `DropOverlayState` no longer contain
  `draggable`.
- `getTargetTileId` has been removed; source removal and structural
  normalization are handled by the context until the operation finishes.

Before:

```ts
const overlay = createDropOverlay(ctx, {
  tile,
  accepts: (data, draggable) => data.type === 'stabs',
  getTargetTileId: (action, op) => tile.id,
  onDrop({ data, draggable }) {
    const source = ctx.getTileDragSourceInfo(draggable);
    if (source?.parentTileId === tile.id) {
      // dropped within the same tile
    }
  },
});
```

After:

```ts
const overlay = createDropOverlay(ctx, {
  tile,
  accepts: (data) => data.type === 'stabs',
  onDrop({ data, source }) {
    if (source?.parentTileId === tile.id) {
      // dropped within the same tile
    }
  },
});
```

Use `source?.parentTileId === tile.id` for own-child checks instead of the
removed `ctx.isOwnChild(draggable, tile.id)`.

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

## Disposal

Contexts created with `createDnd` own their plugin subscriptions; release
them with `dnd[Symbol.dispose]()` when the owner goes away. Entities have no
disposal lifecycle — detaching `drag` / `drop` / `dragHandle` unregisters
them. Tile registrations are owned by `TileInstance`, which calls the cleanup
returned by `TilerContext.registerTile` when it unmounts.
