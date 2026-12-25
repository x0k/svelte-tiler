<script lang="ts">
  import {
    createDnd,
    createDraggable,
    itemType,
    resolveTarget,
  } from '@x0k/svelte-dnd';
  import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
  import { prepareGhostClone } from '@x0k/svelte-dnd/platforms/dom/ghost';
  import { ghost } from '@x0k/svelte-dnd/plugins/ghost';
  import {
    clickSuppression,
    pointerSensor,
    selectionLock,
    touchPointer,
  } from '@x0k/svelte-dnd/plugins/pointer-sensor';
  import type { Component } from 'svelte';
  import type { HTMLAttributes } from 'svelte/elements';
  import CodiconClose from '~icons/codicon/close';
  import CodiconCloseAll from '~icons/codicon/close-all';
  import CodiconCopy from '~icons/codicon/copy';
  import CodiconLinkExternal from '~icons/codicon/link-external';
  import MaterialIconThemeSvelte from '~icons/material-icon-theme/svelte';

  import {
    createTileTypeGuard,
    setTilerContext,
    Panel,
    TilerContext,
    type Tile,
    type TileDefinition,
    type TileDraggable,
  } from '#lib/index.js';
  import type { Constraint } from '#lib/shared/constraints.js';
  import { fromConstant, fromRecord } from '#lib/shared/registry.js';
  import * as Leaf from '#lib/tiles/leaf.svelte';
  import * as Split from '#lib/tiles/split.svelte';
  import * as STabs from '#lib/tiles/stabs.svelte';
  import * as Tabs from '#lib/tiles/tabs.svelte';

  import { copyTextToClipboard } from './clipboard.ts';
  import ExplorerNode from './components/explorer-node.svelte';
  import FileIcon from './components/file-icon.svelte';
  import Sidebar from './components/sidebar.svelte';
  import {
    buildTree,
    getFileExtension,
    type FileNode,
    type TreeNode,
  } from './file-tree.ts';
  import { createReplLink } from './repl.ts';

  const files = Object.assign(
    import.meta.glob(['./docs/*', './*.md'], {
      base: '../../',
      import: 'default',
      query: '?marked',
    }),
    import.meta.glob(['./lib/**/*', './examples/*.svelte'], {
      base: '../',
      import: 'default',
      query: '?shiki',
    }),
    import.meta.glob('./package.json', {
      base: '../../',
      import: 'default',
      query: '?shiki',
    })
  );

  const examples = import.meta.glob('./examples/*', {
    base: '../',
    import: 'default',
  }) as Record<string, () => Promise<Component>>;
  const exampleContents = import.meta.glob(
    ['./examples/*', './lib/tiles/*.svelte'],
    {
      base: '../',
      import: 'default',
      query: '?example',
    }
  ) as Record<string, () => Promise<string>>;

  let portalEl: HTMLDivElement | undefined;
  const dndPlatform = {
    ...platform,
    prepareGhostClone,
    rootElement: () => {
      if (!portalEl) {
        throw new Error('Portal element is not mounted');
      }
      return portalEl;
    },
  };
  const dnd = createDnd({
    platform: dndPlatform,
    resolveTarget,
    itemType: itemType<Tile>(),
    plugins: [
      pointerSensor({
        clickSuppression: clickSuppression(),
        lockSelection: selectionLock(),
        touch: touchPointer(),
      }),
      ghost(),
    ],
  });
  $effect(() => () => {
    dnd[Symbol.dispose]();
  });

  const isTabsTile = createTileTypeGuard(Tabs);
  const isSplitTile = createTileTypeGuard(Split);

  const definitions = {
    leaf: Leaf,
    split: {
      ...Split,
      onRemoveChild(ctx, tile, index) {
        const c = tile.children[index];
        if (tile.id === layout.id && isTabsTile(c)) {
          Tabs.onClear(ctx, c);
          return;
        }
        if (c.id === activeTabsId) {
          activeTabsId = tile.children[index > 0 ? index - 1 : 1].id;
        }
        Split.onRemoveChild(ctx, tile, index);
      },
    } satisfies TileDefinition<Split.Tile>,
    tabs: {
      ...Tabs,
      onInsert(ctx, tile, index, data) {
        Tabs.onInsert(ctx, tile, index, data);
        activeTabsId = tile.id;
      },
    } satisfies TileDefinition<Tabs.Tile>,
    stabs: STabs,
  };
  const ctx = new TilerContext({
    dnd,
    definitions,
  });
  setTilerContext(ctx);

  const defaultConstraints: Constraint[] = [
    { type: 'minSize', unit: 'px', value: 160 },
  ];
  const createLeaf = Leaf.setup(fromConstant(leaf));
  function isExamplePath(path: string) {
    return (
      path.startsWith('./examples/') && getFileExtension(path) === 'svelte'
    );
  }
  function isTilePath(path: string) {
    return path.startsWith('./lib/tiles/');
  }
  function createFileLeaf(path: string) {
    const leaf = isExamplePath(path)
      ? Split.create({
          gapPx: 1,
          children: [
            {
              tile: createLeaf(path),
            },
            {
              tile: createLeaf(`example:${path}`),
            },
          ],
        })
      : createLeaf(path);
    leaf.id = path;
    return leaf;
  }
  const createTabs = Tabs.setup({
    headers: fromRecord({
      tabHeader,
    }),
    actions: fromRecord({
      actions,
    }),
    empty: fromRecord({
      empty,
    }),
    applySplit({ parent, type, pivot, adjacent, offset }) {
      if (
        parent &&
        isSplitTile(parent) &&
        parent.direction === type &&
        parent.id !== layout.id
      ) {
        const index =
          parent.children.findIndex((c) => c.id === pivot.id) + offset;
        ctx.insertIntoTile(parent.id, 'split', index, {
          children: [adjacent],
          constraints: [defaultConstraints],
        });
        return;
      }
      const children = (
        offset === 0 ? [adjacent, pivot] : [pivot, adjacent]
      ).map((tile) => ({ tile, constraints: defaultConstraints }));
      ctx.replace(
        parent && parent.children.length < 2 ? parent : pivot,
        Split.create({
          direction: type,
          children,
          gapPx: 1,
        })
      );
      activeTabsId = adjacent.id;
    },
  });
  const firstTabs = createTabs({
    headersDirection: 'row',
    tabHeader: 'tabHeader',
    actions: 'actions',
    empty: 'empty',
    tabs: [['README.md', createFileLeaf('./README.md')]],
  });
  let layout = $state(
    Split.create({
      direction: 'row',
      gapPx: 0,
      children: [
        {
          tile: createLeaf('sidebar'),
          weight: 0.2,
          constraints: [
            { type: 'minSize', unit: 'px', value: 200 },
            { type: 'collapsedSize', unit: 'px', value: 0 },
          ],
        },
        {
          tile: firstTabs,
          constraints: defaultConstraints,
        },
      ],
    })
  );

  function tabsFromTreeNode(node: TreeNode): Array<[string, Tile]> {
    if (node.type === 'file') {
      return [[node.name, createFileLeaf(node.path)]];
    }
    return node.children.flatMap(tabsFromTreeNode);
  }

  function createTreeNodeDraggable(node: TreeNode): TileDraggable {
    let cached: Tile | undefined;
    return createDraggable(ctx.dnd, {
      id: node.id,
      data: () =>
        (cached ??= createTabs({
          headersDirection: 'row',
          tabHeader: 'tabHeader',
          actions: 'actions',
          empty: 'empty',
          tabs: tabsFromTreeNode(node),
        })),
      onBeforeDrop: () => {
        cached = undefined;
      },
    });
  }

  let activeTabsId = $state.raw<string | undefined>(firstTabs.id);
  const activeTabsTile = $derived.by(() => {
    const tile = activeTabsId && ctx.getTileById(activeTabsId);
    return !tile || tile.type !== 'tabs' ? undefined : tile;
  });

  function onFileClick(node: FileNode) {
    if (!activeTabsTile) {
      return;
    }
    const index = activeTabsTile.children.findIndex((c) => c.id === node.path);
    if (index < 0) {
      ctx.insertInto(activeTabsTile, activeTabsTile.children.length, {
        titles: [node.name],
        children: [createFileLeaf(node.path)],
      });
    } else {
      activeTabsTile.selectedTab = index;
    }
  }

  const tree = buildTree(files);

  function handleKeydown(e: KeyboardEvent & { currentTarget: HTMLElement }) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      e.currentTarget.click();
    }
  }

  let restore: (() => void) | undefined;
</script>

<div bind:this={portalEl} class="app">
  <Panel bind:layout />
</div>

{#snippet tabHeader(
  props: HTMLAttributes<HTMLElement>,
  tile: Tabs.Tile,
  i: number
)}
  {const itemCtx = Split.getItemContext()}
  <div
    {...props}
    onclick={() => {
      tile.selectedTab = i;
      activeTabsId = tile.id;
      if (itemCtx.isMinimized()) {
        itemCtx.maximize();
      }
    }}
    ondblclick={() => {
      if (layout.children[1]?.id === tile.id) {
        return;
      }
      if (itemCtx.isMaximized()) {
        if (!restore?.()) {
          itemCtx.minimize();
        }
        restore = undefined;
      } else {
        itemCtx.maximize();
        restore ??= () => itemCtx.restore();
      }
    }}
  >
    <FileIcon extension={getFileExtension(tile.titles[i])} />
    {tile.titles[i]}
    <button
      class="button"
      onclick={(e) => {
        e.stopPropagation();
        ctx.removeChildFrom(tile, i);
      }}
    >
      <CodiconClose />
    </button>
  </div>
{/snippet}

{#snippet actions(tile: Tabs.Tile)}
  {const selected = $derived(tile.children.at(tile.selectedTab))}
  {#if selected && isExamplePath(selected.id)}
    <button
      class="button"
      onclick={async () => {
        const id = selected.id;
        const titleStart = id.lastIndexOf('/');
        const link = await createReplLink(
          id.slice(titleStart + 1, -7),
          await exampleContents[id]()
        );
        window.open(link, '_blank');
      }}
    >
      <CodiconLinkExternal />
    </button>
  {:else if selected && isTilePath(selected.id)}
    <button
      class="button"
      onclick={async () => {
        const content = await exampleContents[selected.id]();
        try {
          await copyTextToClipboard(content);
          window.alert('Text copied!');
        } catch (err) {
          console.error(err);
          window.alert('An error occurred while copying!');
        }
      }}
    >
      <CodiconCopy />
    </button>
  {/if}
  <button
    class="button"
    onclick={() => {
      ctx.remove(tile);
    }}
  >
    <CodiconCloseAll />
  </button>
{/snippet}

{#snippet empty()}
  <MaterialIconThemeSvelte />
{/snippet}

{#snippet leaf(tile: Leaf.Tile, p: Tile | undefined)}
  {const handleClick = () => {
    if (p?.type === 'tabs') {
      activeTabsId = p.id;
    }
  }}
  {#if tile.name === 'sidebar'}
    <Sidebar>
      {#each tree as node (node.id)}
        <ExplorerNode
          {node}
          createDraggable={createTreeNodeDraggable}
          {onFileClick}
        />
      {/each}
    </Sidebar>
  {:else if tile.name.startsWith('example:')}
    <div
      class="example"
      role="tabpanel"
      onkeydown={handleKeydown}
      onclick={handleClick}
      tabindex="0"
    >
      {const Example = $derived(await examples[tile.name.slice(8)]())}
      <Example />
    </div>
  {:else}
    <div
      class={getFileExtension(tile.name) === 'md' ? 'content' : 'code-preview'}
      role="tabpanel"
      onkeydown={handleKeydown}
      onclick={handleClick}
      tabindex="0"
    >
      {@html await files[tile.name]()}
    </div>
  {/if}
{/snippet}

<style>
  .app {
    width: 100%;
    height: 100vh;
  }

  .example {
    padding: 2rem;
    overflow: hidden;
  }
</style>
