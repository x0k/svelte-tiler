# svelte-tiler

A small, unstyled library for building tiling user interfaces.

```sh
npm i svelte-tiler @x0k/svelte-dnd
```

**Features**:

- Serializable state
- Type-safe model extension
- Drag & drop powered by [`@x0k/svelte-dnd`](https://github.com/x0k/svelte-dnd)

## Usage

```svelte
<script lang="ts">
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import { Tiler, type Tile } from 'svelte-tiler';
  import { fromConstant, fromRecord } from 'svelte-tiler/shared/registry';
  import * as Leaf from 'svelte-tiler/tiles/leaf.svelte';
  import * as STabs from 'svelte-tiler/tiles/stabs.svelte';

  const createLeaf = Leaf.setup(fromConstant(leaf));
  const createTabs = STabs.setup({
    bars: fromRecord({ default: tabsBar }),
  });

  const dnd = createDnd({
    platform,
    resolveTarget,
    itemType: itemType<Tile>(),
    plugins: [pointerSensor()],
  });
  $effect(() => () => {
    dnd[Symbol.dispose]();
  });

  let layout = $state(
    createTabs({
      bar: 'default',
      tabs: [
        ['Foo', createLeaf('foo')],
        ['Bar', createLeaf('bar')],
        ['Baz', createLeaf('baz')],
      ],
    })
  );
</script>

<Tiler bind:layout definitions={[Leaf, STabs]} {dnd} />

{#snippet tabsBar(tile: STabs.Tile)}
  <div data-stabs-bar role="tablist">
    {#each tile.titles as title, i (i)}
      <button
        type="button"
        role="tab"
        aria-selected={tile.selectedTab === i}
        onclick={() => (tile.selectedTab = i)}
      >
        {title}
      </button>
    {/each}
  </div>
{/snippet}

{#snippet leaf(tile: Leaf.Tile)}
  {tile.name}
{/snippet}

<style>
  :global {
    [data-stabs] {
      display: flex;
      flex-direction: column;
    }
    [data-stabs-bar] {
      display: flex;
    }
  }
</style>
```

## Mental Model

### Tile

A **Tile** is the fundamental unit of the system. Everything in the layout is represented as a tree of tiles.

The core tile interfaces:

```ts
declare const tileInsertKeys: unique symbol;

export interface TileBase<Type extends string, InsertKeys extends PropertyKey> {
  id: string;
  type: Type;
  children: Tile[];
  // Type-only marker used to derive TileInsertData<T>.
  readonly [tileInsertKeys]?: InsertKeys;
}

export interface Tile {
  id: string;
  type: string;
  children: Tile[];
}
```

`Tile` is the broad structural shape used where the concrete tile type is not known. A tile module extends `TileBase` and exports its concrete interface as `Tile`, along with `TILE_TYPE`, `InsertData` (and `Options` where applicable), its component, and its lifecycle hooks. `Type` is the tile's `type` discriminator, and `InsertKeys` lists extra properties (besides `children`) that are required when inserting into the tile; pass `never` when there are none. `TileInsertData<STabs.Tile>` requires `children` and `titles`, while `TileInsertData<Split.Tile>` only requires `children`. Tile modules do not depend on other tile types.

With a namespace import, refer to the concrete type as `Leaf.Tile`, `Split.Tile`, or `STabs.Tile`:

```ts
import type * as Leaf from 'svelte-tiler/tiles/leaf.svelte';

type ConcreteLeaf = Leaf.Tile;
```

### TileDefinition

In addition to its type definition, every tile must provide a behavioral definition.

Each tile exposes lifecycle hooks that are invoked by the tiler in order to perform structural mutations:

- `onInsert` - invoked to perform insertion of a child tile at the specified index.
- `onRemoveChild` - invoked to remove a child tile at the specified index.
- `onClear` - invoked when the tile itself cannot be removed (e.g. the root tile) and must reset or clear its internal state instead.

Together with `TILE_TYPE` and the Svelte component (`export default`), these hooks form a `TileDefinition`:

```ts
export type TileProps<T extends Tile> = {
  tile: T;
  parent: Tile | undefined;
  child: Snippet<[Tile]>;
};

export type TileComponent<T extends Tile> = Component<TileProps<T>>;

export interface TileDefinition<T extends Tile> {
  readonly TILE_TYPE: T['type'];
  default: TileComponent<T>;
  onInsert: (
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: T,
    index: number,
    data: TileInsertData<T>
  ) => void;
  onRemoveChild: (
    ctx: TilerContext<TileDefinitions, TileDnd>,
    tile: T,
    index: number
  ) => void;
  onClear: (ctx: TilerContext<TileDefinitions, TileDnd>, tile: T) => void;
}
```

The tiler requests a structural change, but the tile fully controls how the mutation is performed.

Definitions are passed as a list of tile modules, such as `definitions={[Leaf, STabs]}`. Each definition's `TILE_TYPE` identifies its tile type at runtime, and `TilerContext` infers its tile union from the list. Definition hooks receive the broad `TilerContext<TileDefinitions, TileDnd>` so tile modules do not depend on an app's inferred definitions.

`TilerContext` takes two required type parameters: `<Definitions, DndType>`. Constructing it as `new TilerContext({ dnd, definitions })` infers both, so methods such as `insertIntoTile` are checked against the registered tile types. Use `TilerContext<TileDefinitions, TileDnd>` when only the broad context is needed. With a lazy `dnd` getter, give the getter a return type to break circular inference (see the Context example below).

Tile components are keyed by tile object identity: replacing a tile with another object unmounts the old component instance and mounts a new one. `tile` is not bindable, and the `child` snippet receives the child `Tile`, not an index (`{@render child(tile.children[i])}`).

For example, an `STabs` tile may decide that when its last child is removed, it should remove itself instead by calling `ctx.remove(tile)`. This mirrors the behavior of tab panels in editors such as VS Code.

This design keeps structural semantics inside the tile while the context provides the mutation primitives.

### Layout

A **Layout** is a state tree that describes the UI structure.

Tiles form a hierarchical tree representing the entire arrangement.
Mutations to this tree update the rendered structure reactively.

Standard tiles are designed so that layouts remain fully serializable.
Each standard tile follows the same principle and provides two entry points:

- `create` - builds tile data from options. It is independent of Svelte context, so layouts can be created outside components. When creating a layout this way, its runtime tile context must still be installed manually inside a component with `setContext`.
- `setup` - installs runtime data into context during component initialization so the tile can be rendered. It returns a parameterized `create` function for convenient use inside a component.

Example:

```ts
export function setup<R extends string>(ctx: Context<R>) {
  setContext(ctx);
  return create<R>;
}
```

### Context

The Tiler component internally works with a `TilerContext`, but you can also create and manage it manually.

> [!NOTE]
> You can use a single `TilerContext` instance for multiple `Panel` components.

Example:

```svelte
<script lang="ts">
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import {
    Panel,
    TilerContext,
    setTilerContext,
    type Tile,
  } from 'svelte-tiler';
  import * as Leaf from 'svelte-tiler/tiles/leaf.svelte';
  import * as STabs from 'svelte-tiler/tiles/stabs.svelte';

  const dnd = createDnd({
    platform,
    resolveTarget,
    itemType: itemType<Tile>(),
    plugins: [pointerSensor()],
  });
  $effect(() => () => {
    dnd[Symbol.dispose]();
  });

  const definitions = [Leaf, STabs];
  const ctx = new TilerContext({ dnd, definitions });
  setTilerContext(ctx);
</script>

<Panel bind:layout />
```

Use `createTileTargetResolver(ctx)` instead of `resolveTarget` from
`@x0k/svelte-dnd` when tile drop targets can nest or overlap across tiles, such
as drop areas inside nested splits or tabs. It ranks eligible tile droppables by
owner tile depth so the innermost tile wins before local priority and geometry;
`resolveTarget` ignores tile depth.

Because the resolver needs the context it resolves, construct `ctx` first with a
lazy `dnd` getter. `TilerContext` reads its options lazily, so this works, and a
return type on the getter breaks the circular type inference:

```ts
const definitions = [Leaf, STabs];
const ctx = new TilerContext({
  get dnd(): TileDnd {
    return dnd;
  },
  definitions,
});
const dnd = createDnd({
  platform,
  resolveTarget: createTileTargetResolver(ctx),
  itemType: itemType<Tile>(),
  plugins: [pointerSensor()],
});
```

When `dnd` already exists, `new TilerContext({ dnd, definitions })` infers both
type parameters without an annotation.

Components can read the installed context with `getTilerContext()`, which
returns the broad `TilerContext<TileDefinitions, TileDnd>`.

The `dnd` option is required: `Tiler`/`TilerContext` do not create one for you. Add plugins such as the cloned-element ghost when creating it:

```svelte
<script lang="ts">
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import { prepareGhostClone } from '@x0k/svelte-dnd/platforms/dom/ghost';
  import { ghost } from '@x0k/svelte-dnd/plugins/ghost';
  import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import type { Tile } from 'svelte-tiler';

  const dnd = createDnd({
    platform: { ...platform, prepareGhostClone },
    resolveTarget,
    itemType: itemType<Tile>(),
    plugins: [pointerSensor(), ghost()],
  });
  $effect(() => () => {
    dnd[Symbol.dispose]();
  });
</script>
```

The ghost plugin requires `prepareGhostClone` on the platform. Ghost clones are appended to the platform's root element (`document.body` by default). Override `rootElement` on the platform object to portal clones elsewhere:

```ts
import { prepareGhostClone } from '@x0k/svelte-dnd/platforms/dom/ghost';

const dnd = createDnd({
  platform: {
    ...platform,
    prepareGhostClone,
    rootElement: () => portalEl,
  },
  resolveTarget,
  itemType: itemType<Tile>(),
  plugins: [pointerSensor(), ghost()],
});
```

`pointerSensor()` ignores touch pointers and leaves click suppression and
selection locking disabled unless you pass the corresponding strategies:
`pointerSensor({ clickSuppression: clickSuppression(), lockSelection: selectionLock(), touch: touchPointer() })`.

Using a custom TilerContext allows you to:

- Programmatically manipulate the layout
- Interact directly with tile operations
- Extend or wrap the context class to inject custom logic
- Centralize control over layout behavior

This makes the system flexible while keeping the layout model predictable and strongly typed.

### Customization

Standard tiles are intentionally shipped unstyled. All visual design decisions - must be implemented by the consumer after reviewing:

- DOM hierarchy
- Available `data-*` attributes
- CSS custom properties

This approach keeps the core layout engine independent of styling concerns and ensures predictable integration into any design system.

If the standard tiles do not meet your requirements, you can freely copy the tile’s source code into your own project,
apply the necessary modifications, and replace the import with your customized version.

## Community

- [Discord](https://discord.gg/hVxFWk7dRn)

## License

MIT
