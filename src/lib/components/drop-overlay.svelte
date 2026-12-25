<script lang="ts" module>
  export type {
    CreateDropOverlayBaseOptions,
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

  import { getTilerContext } from '../context.svelte.js';
  import { createDropOverlayWithOptionalResolve } from '../dnd/drop-overlay.svelte.js';
  import {
    type CreateDropOverlayBaseOptions,
    type DropOverlayResolveOptions,
    type DropOverlayState,
    type DropParts,
  } from '../dnd/index.js';
  import type { Tile } from '../model.js';

  type Props = Omit<CreateDropOverlayBaseOptions<Accepted, Action>, 'id'> &
    DropOverlayResolveOptions<Accepted, Action> & {
      children: Snippet<[DropOverlayState<Action>]>;
    };

  let props: Props = $props();
  const id = $props.id();
  const ctx = getTilerContext();

  const overlay = createDropOverlayWithOptionalResolve<Accepted, Action>(ctx, {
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
