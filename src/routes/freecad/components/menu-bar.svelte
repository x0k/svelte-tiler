<script lang="ts">
  import { resolve } from '$app/paths';
  import Switch from '~icons/codicon/arrow-swap';
  import GitHub from '~icons/codicon/github-inverted';

  import type { FreecadWorkspace } from '../workspace.svelte.ts';
  import FcIcon from './fc-icon.svelte';

  const { workspace }: { workspace: FreecadWorkspace } = $props();

  type MenuId = 'view' | 'tools' | 'help';

  let openMenu = $state<MenuId | undefined>(undefined);

  function toggleMenu(id: MenuId) {
    openMenu = openMenu === id ? undefined : id;
  }

  function hoverMenu(id: MenuId) {
    if (openMenu && openMenu !== id) {
      openMenu = id;
    }
  }

  function closeMenus() {
    openMenu = undefined;
  }

  function onWindowClick(e: MouseEvent) {
    if (e.target instanceof Element && e.target.closest('.fc-menubar')) {
      return;
    }
    closeMenus();
  }

  function run(action: () => void) {
    closeMenus();
    action();
  }
</script>

<svelte:window
  onclick={onWindowClick}
  onkeydown={(e) => {
    if (e.key === 'Escape') {
      closeMenus();
    }
  }}
/>

<div class="fc-menubar" role="menubar" aria-label="Application menu">
  <div class="fc-menu-root">
    <button
      type="button"
      class="fc-menu-top {openMenu === 'view' ? 'active' : ''}"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={openMenu === 'view'}
      onclick={(e) => {
        e.stopPropagation();
        toggleMenu('view');
      }}
      onmouseenter={() => hoverMenu('view')}
    >
      View
    </button>
    {#if openMenu === 'view'}
      <div class="fc-menu-dropdown" role="menu" tabindex="-1" aria-label="View">
        {#each workspace.menuPanels as panel (panel.id)}
          <button
            type="button"
            class="fc-menu-item fc-check-item"
            role="menuitemcheckbox"
            aria-checked={panel.open}
            onclick={() => run(() => workspace.togglePanel(panel.id))}
          >
            <span class="fc-check-slot">
              {#if panel.open}
                <FcIcon name="check" size={12} />
              {/if}
            </span>
            <span>{panel.title}</span>
          </button>
        {/each}
        <div class="fc-menu-separator" role="separator"></div>
        <button
          type="button"
          class="fc-menu-item fc-check-item"
          role="menuitemcheckbox"
          aria-checked={workspace.fullscreen}
          onclick={() => run(workspace.toggleFullscreen)}
        >
          <span class="fc-check-slot">
            {#if workspace.fullscreen}
              <FcIcon name="check" size={12} />
            {/if}
          </span>
          <span>{workspace.fullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
        </button>
      </div>
    {/if}
  </div>

  <div class="fc-menu-root">
    <button
      type="button"
      class="fc-menu-top {openMenu === 'tools' ? 'active' : ''}"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={openMenu === 'tools'}
      onclick={(e) => {
        e.stopPropagation();
        toggleMenu('tools');
      }}
      onmouseenter={() => hoverMenu('tools')}
    >
      Tools
    </button>
    {#if openMenu === 'tools'}
      <div
        class="fc-menu-dropdown"
        role="menu"
        tabindex="-1"
        aria-label="Tools"
      >
        <button
          type="button"
          class="fc-menu-item"
          role="menuitem"
          onclick={() => run(workspace.resetLayout)}
        >
          Reset Layout
        </button>
      </div>
    {/if}
  </div>

  <div class="fc-menu-root">
    <button
      type="button"
      class="fc-menu-top {openMenu === 'help' ? 'active' : ''}"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={openMenu === 'help'}
      onclick={(e) => {
        e.stopPropagation();
        toggleMenu('help');
      }}
      onmouseenter={() => hoverMenu('help')}
    >
      Help
    </button>
    {#if openMenu === 'help'}
      <div class="fc-menu-dropdown" role="menu" tabindex="-1" aria-label="Help">
        <button
          type="button"
          class="fc-menu-item"
          role="menuitem"
          onclick={() => run(workspace.openAbout)}
        >
          About svelte-tiler
        </button>
      </div>
    {/if}
  </div>

  <div class="fc-menubar-actions">
    <a
      class="fc-top-link"
      href="https://github.com/x0k/svelte-tiler"
      target="_blank"
      rel="noreferrer"
      title="GitHub repository"
    >
      <GitHub />
      <span>GitHub</span>
    </a>
    <a class="fc-top-link" href={resolve('/')} title="Switch to VS Code view">
      <Switch />
      <span>VS Code view</span>
    </a>
  </div>
</div>
