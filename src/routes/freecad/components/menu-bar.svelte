<script lang="ts">
  import { resolve } from '$app/paths';
  import Switch from '~icons/codicon/arrow-swap';
  import GitHub from '~icons/codicon/github-inverted';

  import type { FreecadWorkspace } from '../workspace.svelte.ts';
  import FcIcon from './fc-icon.svelte';

  const { workspace }: { workspace: FreecadWorkspace } = $props();

  type MenuId = 'file' | 'edit' | 'view' | 'tools' | 'windows' | 'help';

  let openMenu = $state<MenuId | undefined>(undefined);
  let panelsOpen = $state(false);

  function toggleMenu(id: MenuId) {
    if (openMenu === id) {
      openMenu = undefined;
      return;
    }
    openMenu = id;
    panelsOpen = false;
  }

  function hoverMenu(id: MenuId) {
    if (openMenu && openMenu !== id) {
      openMenu = id;
      panelsOpen = false;
    }
  }

  function closeMenus() {
    openMenu = undefined;
    panelsOpen = false;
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
      class="fc-menu-top {openMenu === 'file' ? 'active' : ''}"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={openMenu === 'file'}
      onclick={(e) => {
        e.stopPropagation();
        toggleMenu('file');
      }}
      onmouseenter={() => hoverMenu('file')}
    >
      File
    </button>
    {#if openMenu === 'file'}
      <div class="fc-menu-dropdown" role="menu" tabindex="-1" aria-label="File">
        {#each workspace.fileMenuItems as item (item.id)}
          <button
            type="button"
            class="fc-menu-item"
            role="menuitem"
            onclick={() => run(() => workspace.openFile(item.path, item.title))}
          >
            {item.label}
          </button>
        {/each}
      </div>
    {/if}
  </div>

  <div class="fc-menu-root">
    <button
      type="button"
      class="fc-menu-top {openMenu === 'edit' ? 'active' : ''}"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={openMenu === 'edit'}
      onclick={(e) => {
        e.stopPropagation();
        toggleMenu('edit');
      }}
      onmouseenter={() => hoverMenu('edit')}
    >
      Edit
    </button>
    {#if openMenu === 'edit'}
      <div class="fc-menu-dropdown" role="menu" tabindex="-1" aria-label="Edit">
        <button
          type="button"
          class="fc-menu-item"
          role="menuitem"
          disabled={!workspace.canCopySource}
          aria-disabled={!workspace.canCopySource}
          onclick={() => run(workspace.copyActiveSource)}
        >
          Copy Source
        </button>
        <button
          type="button"
          class="fc-menu-item"
          role="menuitem"
          disabled={!workspace.canCopyPath}
          aria-disabled={!workspace.canCopyPath}
          onclick={() => run(workspace.copyActivePath)}
        >
          Copy Document Path
        </button>
      </div>
    {/if}
  </div>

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
        <div
          class="fc-submenu"
          role="none"
          onmouseenter={() => (panelsOpen = true)}
          onmouseleave={() => (panelsOpen = false)}
        >
          <button
            type="button"
            class="fc-menu-item fc-submenu-trigger"
            role="menuitem"
            aria-haspopup="menu"
            aria-expanded={panelsOpen}
            onclick={(e) => {
              e.stopPropagation();
              panelsOpen = true;
            }}
          >
            <span>Panels</span>
            <FcIcon name="chevron-right" size={12} />
          </button>
          {#if panelsOpen}
            <div
              class="fc-submenu-dropdown"
              role="menu"
              tabindex="-1"
              aria-label="Panels"
            >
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
            </div>
          {/if}
        </div>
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
          disabled={!workspace.canOpenPlayground}
          aria-disabled={!workspace.canOpenPlayground}
          onclick={() => run(workspace.openActivePlayground)}
        >
          Open in Svelte Playground
        </button>
        <div class="fc-menu-separator" role="separator"></div>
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
      class="fc-menu-top {openMenu === 'windows' ? 'active' : ''}"
      role="menuitem"
      aria-haspopup="menu"
      aria-expanded={openMenu === 'windows'}
      onclick={(e) => {
        e.stopPropagation();
        toggleMenu('windows');
      }}
      onmouseenter={() => hoverMenu('windows')}
    >
      Windows
    </button>
    {#if openMenu === 'windows'}
      <div
        class="fc-menu-dropdown"
        role="menu"
        tabindex="-1"
        aria-label="Windows"
      >
        {#if workspace.floatingMenuItems.length === 0}
          <div
            class="fc-menu-item disabled"
            role="menuitem"
            aria-disabled="true"
          >
            No floating panels
          </div>
        {:else}
          {#each workspace.floatingMenuItems as win (win.id)}
            <button
              type="button"
              class="fc-menu-item"
              role="menuitem"
              onclick={() => run(() => workspace.focusWindow(win.id))}
            >
              <span class="fc-check-slot">
                <FcIcon name="float" size={12} />
              </span>
              <span>{win.title}</span>
            </button>
          {/each}
          <div class="fc-menu-separator" role="separator"></div>
          <button
            type="button"
            class="fc-menu-item"
            role="menuitem"
            onclick={() => run(workspace.dockAllFloating)}
          >
            Dock All Floating Panels
          </button>
          <button
            type="button"
            class="fc-menu-item"
            role="menuitem"
            onclick={() => run(workspace.closeAllFloating)}
          >
            Close All Floating Windows
          </button>
        {/if}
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
