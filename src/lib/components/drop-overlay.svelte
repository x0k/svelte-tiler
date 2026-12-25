<script lang="ts" module>
  export type {
    CreateDropOverlayOptions,
    DropGeometry,
    DropOverlayDropContext,
    DropOverlayState,
    DropPoint,
    DropParts,
    DropRect,
    DropResolveInput,
    DropResolver,
  } from '../dnd/index.js';
</script>

<script lang="ts" generics="Accepted extends Tile, Action">
  import type { Snippet } from 'svelte';

  import { getTilerContext, type TileDefinitions } from '../context.js';
  import {
    createDropOverlay,
    type CreateDropOverlayOptions,
    type DropOverlayState,
    type TileDnd,
  } from '../dnd/index.js';
  import type { Tile } from '../model.js';

  type Props = Omit<CreateDropOverlayOptions<Accepted, Action>, 'id'> & {
    children: Snippet<[DropOverlayState<Action>]>;
  };

  let props: Props = $props();
  const id = $props.id();
  const ctx = getTilerContext<TileDefinitions, TileDnd>();

  const overlay = createDropOverlay(ctx, {
    id,
    get tile() {
      return props.tile;
    },
    get accepts() {
      return props.accepts;
    },
    get resolve() {
      return props.resolve;
    },
    get onDrop() {
      return props.onDrop;
    },
    get edgeRatio() {
      return props.edgeRatio;
    },
    get priority() {
      return props.priority;
    },
    get removeSource() {
      return props.removeSource;
    },
  });
</script>

{@render props.children(overlay)}
