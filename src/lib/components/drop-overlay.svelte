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

<script lang="ts" generics="Accepted extends Tile, Action = DropParts">
  import type { Snippet } from 'svelte';

  import { getTilerContext } from '../context.js';
  import {
    createDropOverlay,
    type CreateDropOverlayOptions,
    type DropOverlayState,
    type DropParts,
  } from '../dnd/index.js';
  import type { Tile } from '../model.js';

  type Props = Omit<CreateDropOverlayOptions<Accepted, Action>, 'id'> & {
    children: Snippet<[DropOverlayState<Action>]>;
  };

  let props: Props = $props();
  const id = $props.id();
  const ctx = getTilerContext();

  const overlay = createDropOverlay<Accepted, Action>(ctx, {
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
    get getTargetTileId() {
      return props.getTargetTileId;
    },
    get removeSource() {
      return props.removeSource;
    },
  });
</script>

{@render props.children(overlay)}
