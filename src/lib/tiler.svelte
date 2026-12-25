<script lang="ts">
  import { untrack } from 'svelte';

  import {
    setTilerContext,
    TilerContext,
    type TileDefinitions,
    type TilerContextOptions,
  } from './context.svelte.js';
  import type { TileDnd } from './dnd/index.js';
  import type { Tile } from './model.js';
  import Panel from './panel.svelte';

  let {
    layout = $bindable(),
    ...rest
  }: {
    layout: Tile | undefined;
  } & TilerContextOptions<TileDefinitions, TileDnd> = $props();

  setTilerContext(
    untrack(() => new TilerContext<TileDefinitions, TileDnd>(rest))
  );
</script>

<Panel bind:layout />
