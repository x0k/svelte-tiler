<script lang="ts" module>
  const FOCUSABLE_SELECTOR = `
  a[href],
  button:not([disabled]),
  input:not([disabled]),
  textarea:not([disabled]),
  select:not([disabled]),
  [tabindex]:not([tabindex="-1"])
`;

  function isFocusable(el: Element): el is HTMLElement {
    return (
      el instanceof HTMLElement && el.tabIndex >= 0 && el.offsetParent !== null
    );
  }

  export function moveFocus(
    direction: 1 | -1,
    root: ParentNode = document
  ): void {
    const focusables = Array.from(
      root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
    ).filter(isFocusable);

    if (focusables.length === 0) return;

    const active = document.activeElement;
    const currentIndex =
      active instanceof HTMLElement ? focusables.indexOf(active) : -1;

    const nextIndex =
      currentIndex === -1
        ? 0
        : (currentIndex + direction + focusables.length) % focusables.length;

    focusables[nextIndex].focus();
  }
</script>

<script lang="ts">
  import { drag, isDragged } from '@x0k/svelte-dnd';
  import type { Snippet } from 'svelte';
  import type { SvelteSet } from 'svelte/reactivity';
  import ChevronDown from '~icons/codicon/chevron-down';
  import ChevronRight from '~icons/codicon/chevron-right';

  import type { TileDraggable } from '#lib/index.js';

  import { type FileNode, type TreeNode } from '../file-tree.ts';
  import ExplorerNode from './explorer-node.svelte';

  const {
    node,
    level = 1,
    indentStep = 10,
    selectedPath,
    openIds,
    icon,
    createDraggable,
    onFileClick,
  }: {
    node: TreeNode;
    level?: number;
    indentStep?: number;
    selectedPath?: string;
    openIds: SvelteSet<string>;
    icon: Snippet<[TreeNode, boolean]>;
    createDraggable: (node: TreeNode) => TileDraggable;
    onFileClick: (node: FileNode) => void;
  } = $props();

  const open = $derived(openIds.has(node.id));

  function toggle() {
    if (openIds.has(node.id)) {
      openIds.delete(node.id);
    } else {
      openIds.add(node.id);
    }
  }

  const draggable = $derived(createDraggable(node));

  const padding = $derived(level * indentStep);

  function keyDownHandler(
    e: KeyboardEvent & {
      currentTarget: HTMLElement;
    }
  ) {
    switch (e.key) {
      case 'Enter':
      case ' ':
        e.preventDefault();
        e.currentTarget.click();
        break;
      case 'ArrowDown':
        moveFocus(1);
        break;
      case 'ArrowUp':
        moveFocus(-1);
        break;
    }
  }
</script>

{#if node.type === 'folder'}
  <div
    {@attach drag(draggable)}
    class="item folder indent"
    style="padding-left: {padding}px"
    onclick={toggle}
    role="treeitem"
    aria-expanded={open}
    aria-selected="false"
    tabindex="0"
    onkeydown={keyDownHandler}
  >
    <span class="chevron">
      {#if open}
        <ChevronDown />
      {:else}
        <ChevronRight />
      {/if}
    </span>

    {@render icon(node, open)}

    <span class="label">{node.name}</span>
  </div>

  {#if open}
    {#each node.children as child (child.id)}
      <ExplorerNode
        {createDraggable}
        {onFileClick}
        node={child}
        level={level + 1}
        {indentStep}
        {selectedPath}
        {openIds}
        {icon}
      />
    {/each}
  {/if}
{:else}
  <div
    {@attach drag(draggable)}
    data-dragged={isDragged(draggable)}
    class={{ 'item file indent': true, selected: node.path === selectedPath }}
    role="treeitem"
    aria-selected={node.path === selectedPath}
    tabindex="0"
    style="padding-left: {padding}px"
    onclick={() => onFileClick(node)}
    onkeydown={keyDownHandler}
  >
    <span class="chevron-placeholder"></span>
    {@render icon(node, false)}
    <span class="label">{node.name}</span>
  </div>
{/if}
