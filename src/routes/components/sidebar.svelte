<script lang="ts">
  import { resolve } from '$app/paths';
  import type { Snippet } from 'svelte';
  import FreecadIcon from '~icons/codicon/arrow-swap';
  import CollapseAll from '~icons/codicon/collapse-all';
  import GitHub from '~icons/codicon/github-inverted';

  const {
    children,
    canCollapseAll,
    onCollapseAll,
  }: {
    children: Snippet;
    canCollapseAll: boolean;
    onCollapseAll: () => void;
  } = $props();
</script>

<div class="sidebar">
  <div class="sidebar-header">
    <span class="title">svelte-tiler</span>

    <div class="actions">
      <button
        class="icon-button"
        type="button"
        title="Collapse all"
        aria-label="Collapse all"
        disabled={!canCollapseAll}
        onclick={onCollapseAll}
      >
        <CollapseAll />
      </button>
    </div>
  </div>

  <div class="explorer" role="tree" tabindex="0">
    {@render children()}
  </div>

  <div class="sidebar-footer">
    <a
      class="footer-link"
      href={resolve('/freecad')}
      title="Switch to FreeCAD view"
    >
      <FreecadIcon />
      <span>FreeCAD view</span>
    </a>
    <a
      class="footer-link"
      href="https://github.com/x0k/svelte-tiler"
      target="_blank"
      rel="noreferrer"
    >
      <GitHub />
      <span>GitHub repository</span>
    </a>
  </div>
</div>
