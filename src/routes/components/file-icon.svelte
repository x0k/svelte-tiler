<script lang="ts" module>
  import type { Component } from 'svelte';
  import CodiconFile from '~icons/codicon/file';
  import MaterialIconThemeJson from '~icons/material-icon-theme/json';
  import MaterialIconThemeMarkdown from '~icons/material-icon-theme/markdown';
  import MaterialIconThemeSvelte from '~icons/material-icon-theme/svelte';
  import MaterialIconThemeTypescript from '~icons/material-icon-theme/typescript';

  const icons: Record<string, Component> = {
    ts: MaterialIconThemeTypescript,
    svelte: MaterialIconThemeSvelte,
    md: MaterialIconThemeMarkdown,
    json: MaterialIconThemeJson,
  };
</script>

<script lang="ts">
  const { extension }: { extension: string } = $props();

  const Icon = $derived(icons[extension] ?? CodiconFile);
</script>

<Icon />
