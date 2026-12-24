---
'svelte-tiler': minor
---

Migrate drag-and-drop to [`@x0k/svelte-dnd`](https://github.com/x0k/svelte-dnd) (now a peer dependency — install it alongside `svelte-tiler`).

**Breaking changes:**

- The internal drag-and-drop engine (`svelte-tiler/shared/dnd.svelte` — `DndContext`, `DragSource`, `DropTarget`, `ClonedGhost`, `SimpleAutoScroller`) is removed. Use `@x0k/svelte-dnd` directly: create contexts with `createDnd({ platform, resolveTarget, itemType, plugins })` (`@x0k/svelte-dnd/platforms/dom/core`, `@x0k/svelte-dnd/plugins/*`), entities with `createDraggable`/`createDroppable`, and bind them with the `drag`/`drop`/`dragHandle` attachments. See the [migration guide](docs/migration-svelte-dnd.md).
- `TileDragSource` / `TileDropTarget` classes are replaced by `createTileDraggable` / `createTileDroppable` helpers exported from `svelte-tiler`.
- `TilerContextOptions.dnd` is now **required** and expects a `Dnd` from `@x0k/svelte-dnd` — create one with `createDnd({ platform, resolveTarget, itemType: itemType<Tile>(), plugins: [pointerSensor(), ...] })` and pass it to `Tiler`/`TilerContext`. Pass `resolveTarget` as a `createDnd` option; when using `ghost()`, add `prepareGhostClone` to the platform; and opt into click suppression, selection locking and touch dragging when calling `pointerSensor()`. Entity descriptors have no disposal — `drag`/`drop` attachments own registration.
- Snippets that received a `DragSource` (tab headers in the `tabs` tile, the split `resizer`) now receive a `Draggable` entity from `@x0k/svelte-dnd` — use `drag`/`dragHandle` attachments and `isDragged` instead of `.register` / `.registerHandle` / `.isDragged`.
