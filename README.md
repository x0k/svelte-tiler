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
<script>
  import { fromConstant } from 'svelte-tiler/shared/registry';
  import { Tiler, type Tile } from 'svelte-tiler';
  import * as Leaf from 'svelte-tiler/tiles/leaf.svelte';
  import * as Tabs from 'svelte-tiler/tiles/tabs.svelte';
  import { createDnd, itemType, resolveTarget } from '@x0k/svelte-dnd';
  import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';

  const createLeaf = Leaf.setup(fromConstant(leaf));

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
    Tabs.create({
      tabs: [
        ['Foo', createLeaf('foo')],
        ['Bar', createLeaf('bar')],
        ['Baz', createLeaf('baz')],
      ],
    })
  );
</script>

<Tiler bind:layout definitions={{ leaf: Leaf, tabs: Tabs }} {dnd} />

{#snippet leaf(tile: Leaf.Tile)}
  {tile.name}
{/snippet}

<style>
  :global {
    [data-tabs] {
      display: flex;
      flex-direction: column;
    }
    [data-tabs-bar] {
      display: flex;
    }
    [data-tabs-list] {}
    [data-tabs-header] {
      &[aria-selected='true'] {}
      &[data-over='true'] {}
    }
    [data-tabs-content] {
      flex-grow: 1;
      &[data-over='true'] {}
    }
  }
</style>
```

## Mental Model

This section explains the conceptual model behind the library and how its core pieces fit together.

### Tile

A **Tile** is the fundamental unit of the system. Everything in the layout is represented as a tree of tiles.

Base type definitions:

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

This definition:

- Establishes a minimal structural contract (`id`, `type`, `children`)
- Keeps each tile type isolated in its own module instead of relying on global declaration merging
- Provides a broad `Tile` shape for generic tree operations and a concrete `TileBase<Type, InsertKeys>` marker for typed tile modules

Each tile module exports its concrete interface as `Tile`. With a namespace import, use `Leaf.Tile`, `Split.Tile`, `Tabs.Tile`, or `STabs.Tile`. Tile modules also export the matching `InsertData` (and `Options` where applicable) under the same namespace. Import the concrete tile type where you need its fields:

```ts
import type * as Leaf from 'svelte-tiler/tiles/leaf.svelte';

type ConcreteLeaf = Leaf.Tile;
```

The `Type` generic is the tile type discriminator. The required `InsertKeys` generic lists extra properties required when inserting into a tile; pass `never` when there are no extra required properties. `TileInsertData<Tabs.Tile>` therefore requires both `children` and `titles`, while `TileInsertData<Split.Tile>` only requires `children`. Tile modules do not depend on other tile types.

### TileDefinition

In addition to its type definition, every tile must provide a behavioral definition.

Each tile exposes lifecycle hooks that are invoked by the tiler in order to perform structural mutations:

- `onInsert` - invoked to perform insertion of a child tile at the specified index.
- `onRemoveChild` - invoked to remove a child tile at the specified index.
- `onClear` - invoked when the tile itself cannot be removed (e.g. the root tile) and must reset or clear its internal state instead.

Together with the Svelte component (`export default`), these hooks form a `TileDefinition`:

```ts
export type TileProps<T extends Tile> = {
  tile: T;
  parent: Tile | undefined;
  child: Snippet<[Tile]>;
};

export type TileComponent<T extends Tile> = Component<TileProps<T>>;

export interface TileDefinition<T extends Tile> {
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

Definition hooks receive the broad `TilerContext<TileDefinitions, TileDnd>`: they are part of the definitions map that the context infers, so they cannot depend on that same inferred context type without a circular reference. The constructed context itself still exposes the exact tile union inferred from `definitions`.

`TilerContext` is generic over the definitions map and the DnD context: `<Definitions, DndType>`. Neither type parameter has a default; use `TilerContext<TileDefinitions, TileDnd>` when only the broad context types are needed. When you construct a context from a `definitions` object with an existing `dnd`, `new TilerContext({ dnd, definitions })` infers both type parameters and its union of tile types from those definitions, so methods such as `insertIntoTile` are checked against the tile types you actually registered. If `ctx` and `dnd` reference each other through the lazy `dnd` getter, annotate one side to break the circular inference (as in the example below).

Tile components are keyed by tile object identity: replacing a tile with another object unmounts the old component instance and mounts a new one. `tile` is not bindable, and the `child` snippet receives the child `Tile`, not an index (`{@render child(tile.children[i])}`).

For example, a Tabs tile may decide that when its last child is removed, it should remove itself instead by calling `ctx.remove(tile)`. This mirrors the behavior of tab panels in editors such as VS Code.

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
  import { createDnd, itemType } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import { pointerSensor } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import {
    Panel,
    createTileTargetResolver,
    TilerContext,
    setTilerContext,
    type Tile,
    type TileDnd,
  } from 'svelte-tiler';

  const definitions = {/* your tiles */};
  const ctx: TilerContext<typeof definitions, TileDnd> = new TilerContext({
    get dnd() {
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
  $effect(() => () => {
    dnd[Symbol.dispose]();
  });

  setTilerContext(ctx);
</script>

<Panel bind:layout />
```

`createTileTargetResolver(ctx)` ranks tile droppables by tile depth, then local
priority, then geometry. `TilerContext` reads its options lazily, so `ctx` can
be created before `dnd` and the resolver receives it directly.
`@x0k/svelte-dnd`'s `resolveTarget` ignores tile depth. The `ctx`
annotation breaks the circular type inference between `ctx` and the lazily
referenced `dnd`; when `dnd` already exists,
`new TilerContext({ dnd, definitions })` infers both type parameters without an
annotation.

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
