# svelte-tiler

## 0.10.0

### Minor Changes

- Update `@x0k/svelte-dnd` to `^0.11.0`. `createTileSortable` now exposes `itemAt` and `edgeAt`. ([#32](https://github.com/x0k/svelte-tiler/pull/32))

  [BREAKING] Remove the `dragAndDrop` export from `svelte-tiler`. Import `dragAndDrop` from `@x0k/svelte-dnd` instead.

## 0.9.0

### Minor Changes

- [BREAKING] Improve public tile types and inference: ([#29](https://github.com/x0k/svelte-tiler/pull/29))

  - Tile modules now expose their concrete type as `Tile` (`Leaf.Tile`, `Split.Tile`, `Tabs.Tile`, `STabs.Tile`) instead of registering through `TileRegistry`/`Tiles`.
  - Definitions are passed as a list of tile modules (`definitions={[Leaf, Tabs]}`). Each definition exposes `TILE_TYPE`, and `TileDefinitions` is `readonly TileDefinition<any>[]`.
  - Generic public types no longer have defaults and require explicit type arguments; `TileBase` now takes both the tile type and insert keys.
  - `TilerContext` infers its tile union from the definitions list, and DnD helpers infer concrete tiles from their context and options.
  - `createDropOverlay` requires `resolve` unless `Action` is `DropParts`; `DropOverlay` defaults `Action` to `DropParts`.
  - `createTileSortable` and `SortableList` require a context whose `dnd` type is `TileSortableDnd` (a platform with `layoutRectOf`); `SortableList` takes that context as a `ctx` prop.
  - `TileType` is now `Tile['type']` (`string`) instead of a global registry-key union; `TileTypes<Definitions>` gives the union for a definitions list.
  - `getTilerContext()` takes no type arguments and returns the broad context; `setTilerContext(ctx)` installs a concrete context.
  - `createTileTypeGuard` now takes a tile module and checks its exported `TILE_TYPE` discriminator.

  See the [migration guide](docs/migration-types.md) for before/after examples and the full mapping.

## 0.8.0

### Minor Changes

- Add the headless `SortableList` component (`svelte-tiler/components/sortable-list.svelte`) for building sortable tile lists from the tiler context. ([#26](https://github.com/x0k/svelte-tiler/pull/26))

- Allow creating layouts outside Svelte components. Each standard tile now provides an independent `create` function and `setup` for installing runtime tile data into context; `setContext` is exported for installing context manually when layouts are created separately. ([#25](https://github.com/x0k/svelte-tiler/pull/25))

- Migrate drag-and-drop to [`@x0k/svelte-dnd`](https://github.com/x0k/svelte-dnd) (now a peer dependency — install it alongside `svelte-tiler`). ([#23](https://github.com/x0k/svelte-tiler/pull/23))

  **Breaking changes:**

  - The internal drag-and-drop engine (`svelte-tiler/shared/dnd.svelte` — `DndContext`, `DragSource`, `DropTarget`, `ClonedGhost`, `SimpleAutoScroller`) is removed. Use `@x0k/svelte-dnd` directly: create contexts with `createDnd({ platform, resolveTarget, itemType, plugins })` (`@x0k/svelte-dnd/platforms/dom/core`, `@x0k/svelte-dnd/plugins/*`), entities with `createDraggable`/`createDroppable`, and bind them with the `drag`/`drop`/`dragHandle` attachments. See the [migration guide](docs/migration-svelte-dnd.md).
  - `TileDragSource` / `TileDropTarget` classes are replaced by `createTileDraggable` / `createTileDroppable` helpers exported from `svelte-tiler`.
  - `TilerContextOptions.dnd` is now **required** and expects a `Dnd` from `@x0k/svelte-dnd` — create one with `createDnd({ platform, resolveTarget, itemType: itemType<Tile>(), plugins: [pointerSensor(), ...] })` and pass it to `Tiler`/`TilerContext`. Pass `resolveTarget` as a `createDnd` option; when using `ghost()`, add `prepareGhostClone` to the platform; and opt into click suppression, selection locking and touch dragging when calling `pointerSensor()`. Entity descriptors have no disposal — `drag`/`drop` attachments own registration.
  - Snippets that received a `DragSource` (tab headers in the `tabs` tile, the split `resizer`) now receive a `Draggable` entity from `@x0k/svelte-dnd` — use `drag`/`dragHandle` attachments and `isDragged` instead of `.register` / `.registerHandle` / `.isDragged`.

- Implement the `stabs` tile and add `dragAndDrop`, `createTileSortable`, and `createTileTypeGuard` helpers for building sortable tile bars with `@x0k/svelte-dnd`. `stabs` uses a `content` wrapper snippet `(renderContent, tile, parent)` for content layout and empty states; its `bar` snippet receives `(tile, parent)`. ([#22](https://github.com/x0k/svelte-tiler/pull/22))

- - [BREAKING] Tile components are now keyed by tile object identity. `TileProps` no longer includes `index` or a bindable `tile`, and the `child` snippet receives the child `Tile` instead of an index. `TilerContext.registerTile` now takes the tile depth and returns a dispose callback; each `Tile` object must be mounted at most once per `TilerContext`. ([#28](https://github.com/x0k/svelte-tiler/pull/28))
  - [BREAKING] The `leaf` snippet no longer receives an index; it receives `(tile, parent)`.
  - [BREAKING] Removing a dragged tile now detaches the source immediately while structural normalization (`ctx.remove`/`ctx.replace` from `onRemoveChild`) is deferred until the DnD operation finishes. Custom logic can run on operation completion via `subscribeTileDropFinish`.
- Add depth-aware tile target resolution via `createTileTargetResolver(ctx)` and a headless `DropOverlay` component for building tile drop behavior in userland, including configurable grid/custom resolvers. `DropOverlay`/`createDropOverlay` `accepts` receives only the dragged tile payload, `onDrop` receives `source` and `sourceIndex` instead of the raw draggable, and `createTileDroppable` uses `getOwnerTileId`. `TilerContext` now reads its options lazily, so it can be created before its DnD context. ([#27](https://github.com/x0k/svelte-tiler/pull/27))

  Updates the `@x0k/svelte-dnd` peer dependency to `^0.10.0` for the single-options-object detector API.

## 0.7.0

### Minor Changes

- [BREAKING] Introduce DND plugins system. ([#20](https://github.com/x0k/svelte-tiler/pull/20))

  To migrate, replace the following code:

  ```ts
  const dnd = new DndContext({
    feedback: (e, el) => new ClonedGhost(el, e).attach(portalEl),
  });
  ```

  with:

  ```ts
  const dnd = new DndContext({
    plugins: [
      new ClonedGhost({
        get portalTo() {
          return portalEl;
        },
      }),
    ],
  });
  ```

  Replace: `Draggable` -> `DragSource`, `Droppable` -> `DropTarget`.

  `onStart` method now receives `Draggable` instead of `HTMLElement`:

  ```diff
  -onStart(_: PointerEvent, el: HTMLElement): void {
  +onStart(_: PointerEvent, d: Draggable): void {
  +  const el = d.element;
  ```

- Add `SimpleAutoScroller` DND plugin ([`d6c6fe3`](https://github.com/x0k/svelte-tiler/commit/d6c6fe3b152743e723736aa5c9c5042de80daab3))

## 0.6.1

### Patch Changes

- Fix split width binding ([`42b0544`](https://github.com/x0k/svelte-tiler/commit/42b0544d8b87048bcc4fac2685a70070424894f3))

## 0.6.0

### Minor Changes

- [BREAKING] Allow multiple roots ([#17](https://github.com/x0k/svelte-tiler/pull/17))

### Patch Changes

- Add a button to copy tile code ([`b6f3dba`](https://github.com/x0k/svelte-tiler/commit/b6f3dba76908f9f5d434ecd6874d4a0bd315a30f))

## 0.5.0

### Minor Changes

- [BREAKING] Fix typo `registerHandel` -> `registerHandle` ([`d2d6a07`](https://github.com/x0k/svelte-tiler/commit/d2d6a0704126ff47705b1cdabcac19d292605246))

### Patch Changes

- Fix unsubscribing from events when using `draggable.registerHandle` ([`35c3168`](https://github.com/x0k/svelte-tiler/commit/35c3168ab929392906986067f4090275c3d56694))

## 0.4.0

### Minor Changes

- [#10](https://github.com/x0k/svelte-tiler/pull/10) [`3b35707`](https://github.com/x0k/svelte-tiler/commit/3b35707a9f8ea810b2a2406e76dce2e80a98cab7) Thanks [@x0k](https://github.com/x0k)! - Allow to customize tabs edge ratio

- [#14](https://github.com/x0k/svelte-tiler/pull/14) [`6c982f9`](https://github.com/x0k/svelte-tiler/commit/6c982f92751a3e96e73231ae117ecd2c0cec3666) Thanks [@x0k](https://github.com/x0k)! - Expose `getTileById` tiler context method

- [#12](https://github.com/x0k/svelte-tiler/pull/12) [`c6beb86`](https://github.com/x0k/svelte-tiler/commit/c6beb86453037df508242b140a74fdcdb3defba7) Thanks [@x0k](https://github.com/x0k)! - Extend `SplitAPI`, provide `SplitItemAPI` via context

- [#12](https://github.com/x0k/svelte-tiler/pull/12) [`c6beb86`](https://github.com/x0k/svelte-tiler/commit/c6beb86453037df508242b140a74fdcdb3defba7) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Remove `expand` method from `split` tile.

  Use `restore` or `minimize` instead.

- [#14](https://github.com/x0k/svelte-tiler/pull/14) [`6c982f9`](https://github.com/x0k/svelte-tiler/commit/6c982f92751a3e96e73231ae117ecd2c0cec3666) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Remove `effects` tiler context option

- [#13](https://github.com/x0k/svelte-tiler/pull/13) [`2a8ea23`](https://github.com/x0k/svelte-tiler/commit/2a8ea23153bf39e74ec9f56b69ccf5fec9964c44) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Change the tab header signature to `Snippet<[HTMLAttributes<HTMLElement>, Tiles['tabs'], number, Draggable<Tile>]>`

  Now the root element must be rendered in the snippet, example:

  ```svelte
  {#snippet myTabHeader(props: HTMLAttributes<HTMLElement>, t: Tiles['tabs'], i: number)}
    <div {...props}>
      {t.titles[i]}
    </div>
  {/snippet}
  ```

### Patch Changes

- [`f088a11`](https://github.com/x0k/svelte-tiler/commit/f088a1130a147b2229198eb460e9baf2ce1c0618) Thanks [@x0k](https://github.com/x0k)! - Fix required `svelte` version.

  Version `5.40.0` is required due to the use of the `createContext` API.

- [`1ebd363`](https://github.com/x0k/svelte-tiler/commit/1ebd363fc9cb07d40bfc63519b7c89d30c44bd28) Thanks [@x0k](https://github.com/x0k)! - Set `script: true` for Vite preprocessor.

  Issue: <https://github.com/sveltejs/svelte/issues/17657>

- [#15](https://github.com/x0k/svelte-tiler/pull/15) [`e6ce2e6`](https://github.com/x0k/svelte-tiler/commit/e6ce2e6d7d48245df9320c09a533b774d3970be4) Thanks [@x0k](https://github.com/x0k)! - Fix consistency of weights when removing split child elements

## 0.3.0

### Minor Changes

- [#8](https://github.com/x0k/svelte-tiler/pull/8) [`0baadf0`](https://github.com/x0k/svelte-tiler/commit/0baadf09e23b0920afc1cb43cab6a401f4c6634a) Thanks [@x0k](https://github.com/x0k)! - Export `isCollapsed`, `collapse`, `expand` methods from `split` tile

- [#6](https://github.com/x0k/svelte-tiler/pull/6) [`dab89a1`](https://github.com/x0k/svelte-tiler/commit/dab89a1053a252a8589aa1509fca69c9c67f4378) Thanks [@x0k](https://github.com/x0k)! - Add `collapsedSize` constraint

- [#9](https://github.com/x0k/svelte-tiler/pull/9) [`8277d3c`](https://github.com/x0k/svelte-tiler/commit/8277d3c60d612b6afde2b65a4c5281f429d41957) Thanks [@x0k](https://github.com/x0k)! - Pass `index` and `parent` parameters to a leaf snippet

## 0.2.0

### Minor Changes

- [#4](https://github.com/x0k/svelte-tiler/pull/4) [`56a4a34`](https://github.com/x0k/svelte-tiler/commit/56a4a34a08f1341649acbc3001677f3a10eedcda) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Remove `createSplit` tabs option in favor of `applySplit: (options: SplitOptions) => void`.

  Now the function should modify the layout.

- [#4](https://github.com/x0k/svelte-tiler/pull/4) [`56a4a34`](https://github.com/x0k/svelte-tiler/commit/56a4a34a08f1341649acbc3001677f3a10eedcda) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Introduce `ctx.insertInto` method.

  Now tile also should export `onInsert` function.

- [#4](https://github.com/x0k/svelte-tiler/pull/4) [`56a4a34`](https://github.com/x0k/svelte-tiler/commit/56a4a34a08f1341649acbc3001677f3a10eedcda) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Remove the `bindable` modifier for the `parent` option of tiles

## 0.1.0

### Minor Changes

- [#2](https://github.com/x0k/svelte-tiler/pull/2) [`0d14fbd`](https://github.com/x0k/svelte-tiler/commit/0d14fbdb7c86a40367f28a21e541fded9b7a71a5) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Refactor `TilerContext` implementation

- [#2](https://github.com/x0k/svelte-tiler/pull/2) [`0d14fbd`](https://github.com/x0k/svelte-tiler/commit/0d14fbdb7c86a40367f28a21e541fded9b7a71a5) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Rename `TileDroppable` -> `TileDropTarget`, `tartgetTileId` -> `tileId`.

  Introduce `TileDragSource` class.

- [#2](https://github.com/x0k/svelte-tiler/pull/2) [`0d14fbd`](https://github.com/x0k/svelte-tiler/commit/0d14fbdb7c86a40367f28a21e541fded9b7a71a5) Thanks [@x0k](https://github.com/x0k)! - [BREAKING] Remove on clean logic from split tile

## 0.0.1

### Patch Changes

- [`a5f8295`](https://github.com/x0k/svelte-tiler/commit/a5f8295ade2ffe73ecdc7e68b6c4a643149c2ca3) Thanks [@x0k](https://github.com/x0k)! - Initial release.
