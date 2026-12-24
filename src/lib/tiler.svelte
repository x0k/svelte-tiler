<script lang="ts">
  import { untrack } from 'svelte';

  import {
    setTilerContext,
    TilerContext,
    type TilerContextOptions,
  } from './context.js';
  import type { Tile } from './model.js';
  import Panel from './panel.svelte';

  let {
    layout = $bindable(),
    ...rest
  }: { layout: Tile | undefined } & TilerContextOptions = $props();

  setTilerContext(untrack(() => new TilerContext(rest)));
</script>

<Panel bind:layout />
