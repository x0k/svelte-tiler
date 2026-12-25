import {
  createDraggable,
  currentPointOf,
  sourceOf,
  subscribe,
} from '@x0k/svelte-dnd';

import {
  type DropOverlayDropContext,
  type DropParts,
  type Tile,
  type TileDraggable,
} from '#lib/index.js';
import type { Constraint } from '#lib/shared/constraints.js';
import type * as Leaf from '#lib/tiles/leaf.svelte';
import * as Split from '#lib/tiles/split.svelte';
import type * as STabs from '#lib/tiles/stabs.svelte';

import { copyTextToClipboard } from '../clipboard.ts';
import {
  exampleContents,
  freecadFiles,
  isExamplePath,
  isTilePath,
} from '../docs-data.ts';
import {
  buildTree,
  getFileExtension,
  type FileNode,
  type TreeNode,
} from '../file-tree.ts';
import { createReplLink } from '../repl.ts';
import type { LogEntry } from './components/report-view.svelte';
import type { TaskItem, TaskSection } from './components/tasks-panel.svelte';
import type { CreateFcTabs } from './fc-tabs.ts';
import { createFloatingController } from './floating.svelte.ts';
import { createFreecadContext, type FreecadTile } from './freecad-context.ts';
import { createPanelsController } from './panels.svelte.ts';
import {
  LAYER_TILE_ID,
  MODEL_CONSTRAINTS,
  PANEL_CONSTRAINTS,
  REPORT_CONSTRAINTS,
  SIDE_CONSTRAINTS,
  containsDocumentLeaf,
  createDefaultLayout,
  createFileLeaf,
  firstDocumentTabs,
  isEmptyTabs,
  isLayer,
  isSplit,
  isStabs,
  panelIdForLeaf,
  panelIds,
  panelLeafId,
  panelTitles,
  canTabifyTabs,
  tabsFromTreeNode,
  tabsKind,
  type CreateLeaf,
  type DockPosition,
} from './workspace-layout.ts';

const tree = buildTree(freecadFiles);

function collectFiles(nodes: TreeNode[]): FileNode[] {
  const files: FileNode[] = [];
  for (const node of nodes) {
    if (node.type === 'file') {
      files.push(node);
    } else {
      files.push(...collectFiles(node.children));
    }
  }
  return files;
}

const documentFiles = tree.flatMap((node) => {
  if (node.type === 'file') return [node];
  if (node.name === 'docs') return collectFiles(node.children);
  return [];
});
const examplesFolder = tree.find(
  (node) => node.type === 'folder' && node.name === 'examples'
);
const exampleFiles =
  examplesFolder && examplesFolder.type === 'folder'
    ? collectFiles(examplesFolder.children)
    : [];
const fileMenuItems = [
  ...documentFiles.map((node) => ({
    id: node.id,
    path: node.path,
    title: node.name,
    label: `Open ${node.name}`,
  })),
  ...exampleFiles.map((node) => ({
    id: node.id,
    path: node.path,
    title: node.name,
    label: `Open ${node.name} example`,
  })),
];

type DockPlacement = {
  direction: 'row' | 'column';
  incomingFirst: boolean;
  weight: number;
  constraints: Constraint[];
};

const dockPlacements: Record<DockPosition, DockPlacement> = {
  top: {
    direction: 'column',
    incomingFirst: true,
    weight: 0.3,
    constraints: REPORT_CONSTRAINTS,
  },
  bottom: {
    direction: 'column',
    incomingFirst: false,
    weight: 0.32,
    constraints: REPORT_CONSTRAINTS,
  },
  left: {
    direction: 'row',
    incomingFirst: true,
    weight: 0.3,
    constraints: MODEL_CONSTRAINTS,
  },
  right: {
    direction: 'row',
    incomingFirst: false,
    weight: 0.35,
    constraints: SIDE_CONSTRAINTS,
  },
  center: {
    direction: 'row',
    incomingFirst: false,
    weight: 0.35,
    constraints: SIDE_CONSTRAINTS,
  },
};

export function createFreecadWorkspace({
  getPortalEl,
  createLeaf,
  createTabs,
}: {
  getPortalEl: () => HTMLDivElement | undefined;
  createLeaf: CreateLeaf;
  createTabs: CreateFcTabs;
}) {
  let activeDocTabsId = $state.raw<string | undefined>();
  let aboutOpen = $state(false);
  let fullscreen = $state(false);

  let logSeq = 0;
  function createInitialLog(): LogEntry[] {
    return [
      {
        id: ++logSeq,
        text: 'svelte-tiler ready.',
      },
      {
        id: ++logSeq,
        text: 'Tip: drag a tab to a tile edge to split, or into a matching tab group to tabify.',
      },
      {
        id: ++logSeq,
        text: 'Tip: double-click a tab or drag it outside the viewport to float it.',
      },
      {
        id: ++logSeq,
        text: 'Tip: use View → Panels to hide or restore dock panels.',
      },
    ];
  }

  let logEntries = $state<LogEntry[]>(createInitialLog());

  function log(text: string) {
    const time = new Date().toLocaleTimeString([], {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    logEntries.push({ id: ++logSeq, time, text });
    if (logEntries.length > 120) {
      logEntries.splice(0, logEntries.length - 120);
    }
  }

  const { ctx, dnd, dispose } = createFreecadContext({
    getPortalEl,
    onStabsInsert(tile) {
      activeDocTabsId = tile.id;
    },
  });

  const initialLayout = createDefaultLayout(createLeaf, createTabs);
  let layout = $state<Tile>(initialLayout.root);
  activeDocTabsId = initialLayout.documentTabs.id;

  function getLayerTile() {
    const tile = ctx.getTileById(LAYER_TILE_ID);
    return tile && isLayer(tile) ? tile : undefined;
  }

  function workspaceRoot(): FreecadTile {
    return (getLayerTile()?.children[0] ?? layout) as FreecadTile;
  }

  function placeRootInMain(incoming: FreecadTile, position: DockPosition) {
    const current = workspaceRoot();
    if (isEmptyTabs(current)) {
      ctx.replace(current, incoming);
      return;
    }
    const placement = dockPlacements[position];
    const incomingSide = {
      tile: incoming,
      weight: placement.weight,
      constraints: [...placement.constraints],
    };
    const currentSide = {
      tile: current,
      weight: 1,
      constraints: [...PANEL_CONSTRAINTS],
    };
    ctx.replace(
      current,
      Split.create({
        direction: placement.direction,
        gapPx: 3,
        children: placement.incomingFirst
          ? [incomingSide, currentSide]
          : [currentSide, incomingSide],
      })
    );
  }

  function applySplit({
    parent,
    type,
    pivot,
    adjacent,
    offset,
  }: {
    parent: Tile | undefined;
    type: 'row' | 'column';
    pivot: STabs.Tile;
    adjacent: STabs.Tile;
    offset: number;
  }) {
    const pivotIndex =
      parent && isSplit(parent) && parent.direction === type
        ? parent.children.findIndex((child) => child.id === pivot.id)
        : -1;
    if (parent && isSplit(parent) && pivotIndex >= 0) {
      ctx.insertIntoTile(parent.id, 'split', pivotIndex + offset, {
        children: [adjacent],
        weights: [parent.weights[pivotIndex] ?? 1],
        constraints: [[...PANEL_CONSTRAINTS]],
      });
    } else {
      const tiles = new Array<Split.TileOptions>(2);
      tiles[1 - offset] = {
        tile: pivot,
        constraints: [...PANEL_CONSTRAINTS],
      };
      tiles[offset] = {
        tile: adjacent,
        constraints: [...PANEL_CONSTRAINTS],
      };
      ctx.replace(
        parent && isSplit(parent) && parent.children.length < 2
          ? parent
          : pivot,
        Split.create({
          direction: type,
          children: tiles,
          gapPx: 3,
        })
      );
    }
    if (containsDocumentLeaf(adjacent)) {
      activeDocTabsId = adjacent.id;
    }
    log(`Split panel area ${type === 'row' ? 'horizontally' : 'vertically'}`);
  }

  const floating = createFloatingController({
    ctx,
    createTabs,
    getLayerTile,
    placeRootInMain,
    setActiveDocumentTabs(tabsId) {
      activeDocTabsId = tabsId;
    },
    log,
  });

  const panels = createPanelsController({
    ctx,
    createLeaf,
    createTabs,
    placeRootInMain,
    log,
  });

  function handleTabsDrop(
    tile: STabs.Tile,
    parent: Tile | undefined,
    {
      action: { hpart, vpart },
      data,
      source,
      sourceIndex,
    }: DropOverlayDropContext<STabs.Tile, DropParts>
  ) {
    const dropped = $state.snapshot(data) as unknown as STabs.Tile;
    const isCenter = hpart === 'center' && vpart === 'center';
    if (isCenter) {
      if (!canTabifyTabs(tile, dropped)) return;
      let index = tile.children.findIndex(
        (child) => child.id === dropped.children[0]?.id
      );
      if (index < 0 && source?.parentTileId === tile.id) {
        index = sourceIndex ?? tile.children.length;
      }
      ctx.insertInto(tile, index < 0 ? tile.children.length : index, dropped);
      return;
    }
    applySplit({
      parent,
      type: hpart === 'start' || hpart === 'end' ? 'row' : 'column',
      pivot: tile,
      adjacent: dropped,
      offset:
        hpart === 'start' ? 0 : hpart === 'end' ? 1 : vpart === 'start' ? 0 : 1,
    });
  }

  const activeDocTabsTile = $derived.by(() => {
    const candidate = activeDocTabsId
      ? ctx.getTileById(activeDocTabsId)
      : undefined;
    if (candidate && isStabs(candidate) && tabsKind(candidate) === 'document') {
      return candidate;
    }
    return firstDocumentTabs(layout);
  });

  const activeDocTile = $derived.by(() => {
    const tabs = activeDocTabsTile;
    if (!tabs) return undefined;
    return tabs.children[tabs.selectedTab];
  });

  const activeDocId = $derived(activeDocTile?.id ?? '');

  const activeDocTitle = $derived.by(() => {
    const tabs = activeDocTabsTile;
    if (!tabs) return 'No document';
    return (
      tabs.titles[tabs.selectedTab] ?? tabs.titles[0] ?? 'Untitled document'
    );
  });

  const menuPanels = $derived(
    panelIds.map((id) => ({
      id,
      title: panelTitles[id],
      open: ctx.getTileById(panelLeafId(id)) !== undefined,
    }))
  );

  const openPanelsCount = $derived(
    menuPanels.filter((panel) => panel.open).length
  );
  const openDocTabsCount = $derived(activeDocTabsTile?.children.length ?? 0);

  const selectedPath = $derived(activeDocId);
  const selectedPathLabel = $derived(
    selectedPath.startsWith('./') ? selectedPath.slice(2) : selectedPath
  );

  const canCopySource = $derived(
    isExamplePath(activeDocId) || isTilePath(activeDocId)
  );
  const canOpenPlayground = $derived(isExamplePath(activeDocId));
  const canCopyPath = $derived(activeDocTile !== undefined);

  function subscribeDragCancel() {
    return subscribe(dnd, 'cancel', ({ op, reason }) => {
      if (reason !== 'no-target') return;
      const source = sourceOf(op);
      if (!source) return;
      const info = ctx.getTileDragSourceInfo(source);
      if (!info) return;
      const parent = ctx.getTileById(info.parentTileId);
      if (!parent || !isStabs(parent)) return;
      if (floating.findFloatingWindowForTile(parent.id)) return;
      const index = parent.children.findIndex(
        (child) => child.id === info.childId
      );
      if (index < 0) return;
      floating.floatTab(parent, index, currentPointOf(op));
    });
  }

  function resetLayout() {
    panels.resetPanels();
    floating.resetFloating();
    const fresh = createDefaultLayout(createLeaf, createTabs);
    layout = fresh.root;
    activeDocTabsId = fresh.documentTabs.id;
    logEntries = createInitialLog();
    log('Layout reset to defaults.');
  }

  async function toggleFullscreen() {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.error(err);
      log('Fullscreen is not available in this browser.');
    }
  }

  function watchFullscreen() {
    const onChange = () => {
      fullscreen = Boolean(document.fullscreenElement);
    };
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }

  async function copySource(path: string) {
    try {
      const content = await exampleContents[path]();
      await copyTextToClipboard(content);
      log(`Copied ${path} to the clipboard`);
    } catch (err) {
      console.error(err);
      log(`Unable to copy ${path}`);
    }
  }

  async function openRepl(path: string) {
    const titleStart = path.lastIndexOf('/');
    const link = await createReplLink(
      path.slice(titleStart + 1, -7),
      await exampleContents[path]()
    );
    window.open(link, '_blank');
    log(`Opened ${path} in the Svelte playground`);
  }

  async function copyActiveSource() {
    if (!activeDocId || !canCopySource) return;
    await copySource(activeDocId);
  }

  async function copyActivePath() {
    if (!activeDocId || !canCopyPath) return;
    try {
      await copyTextToClipboard(activeDocId);
      log(`Copied ${activeDocId} to the clipboard`);
    } catch (err) {
      console.error(err);
      log('Unable to copy document path');
    }
  }

  async function openActivePlayground() {
    if (!activeDocId || !canOpenPlayground) return;
    await openRepl(activeDocId);
  }

  function openFile(path: string, title: string) {
    const tabs = activeDocTabsTile;
    if (!tabs) {
      const group = createTabs([[title, createFileLeaf(createLeaf, path)]]);
      placeRootInMain(group, 'center');
      activeDocTabsId = group.id;
      log(`Opened "${title}"`);
      return;
    }
    const index = tabs.children.findIndex((child) => child.id === path);
    if (index < 0) {
      ctx.insertInto(tabs, tabs.children.length, {
        titles: [title],
        children: [createFileLeaf(createLeaf, path)],
      });
      log(`Opened "${title}"`);
    } else {
      tabs.selectedTab = index;
      log(`Switched to "${title}"`);
    }
    activeDocTabsId = tabs.id;
  }

  function onFileClick(node: FileNode) {
    openFile(node.path, node.name);
  }

  function createTreeNodeDraggable(node: TreeNode): TileDraggable {
    let cached: Tile | undefined;
    return createDraggable(ctx.dnd, {
      id: node.id,
      data: () => (cached ??= createTabs(tabsFromTreeNode(node, createLeaf))),
      onBeforeDrop: () => {
        cached = undefined;
      },
    });
  }

  function closeTabsGroup(tile: STabs.Tile) {
    const leaf = tile.children[tile.selectedTab];
    const panelId =
      tile.children.length === 1 && leaf ? panelIdForLeaf(leaf) : undefined;
    if (panelId) {
      panels.hidePanel(panelId);
      return;
    }
    const title = tile.titles[tile.selectedTab] ?? 'tab group';
    ctx.remove(tile);
    log(`Closed "${title}" tab group`);
  }

  function activateTab(tile: STabs.Tile, index: number) {
    tile.selectedTab = index;
    const leaf = tile.children[index];
    if (leaf && !panelIdForLeaf(leaf)) {
      activeDocTabsId = tile.id;
    }
  }

  function toggleFloatTab(tile: STabs.Tile, index: number) {
    const floatingWindow = floating.findFloatingWindowForTile(tile.id);
    if (floatingWindow) {
      floating.dockWindow(floatingWindow.id);
    } else {
      floating.floatTab(tile, index);
    }
  }

  function closeTab(tile: STabs.Tile, index: number) {
    const leaf = tile.children[index];
    const title = tile.titles[index] ?? '';
    const panelId = leaf ? panelIdForLeaf(leaf) : undefined;
    if (panelId) {
      panels.hidePanel(panelId);
    } else {
      ctx.removeChildFrom(tile, index);
      log(`Closed "${title}"`);
    }
  }

  function activateDocFromLeaf(tile: Leaf.Tile, parent: Tile | undefined) {
    if (parent && isStabs(parent) && containsDocumentLeaf(tile)) {
      activeDocTabsId = parent.id;
    }
  }

  function openAbout() {
    aboutOpen = true;
  }

  function closeAbout() {
    aboutOpen = false;
  }

  const tasksSections = $derived.by<TaskSection[]>(() => {
    const documentItems: TaskItem[] = documentFiles.map((node) => ({
      id: `doc:${node.path}`,
      label: node.name,
      icon: getFileExtension(node.name) === 'json' ? 'file-json' : 'doc',
      active: activeDocId === node.path,
      onSelect: () => openFile(node.path, node.name),
    }));

    const exampleItems: TaskItem[] = exampleFiles.map((node) => ({
      id: `example:${node.path}`,
      label: node.name,
      icon: 'component',
      active: activeDocId === node.path,
      hint: 'Open live example',
      onSelect: () => openFile(node.path, node.name),
    }));

    const layoutItems: TaskItem[] = [
      {
        id: 'layout:reset',
        label: 'Reset layout',
        icon: 'refresh',
        hint: 'Restore default dock layout',
        onSelect: resetLayout,
      },
      {
        id: 'layout:about',
        label: 'About svelte-tiler',
        icon: 'info',
        onSelect: openAbout,
      },
    ];

    const documents: TaskSection = {
      id: 'documents',
      title: 'Documents',
      icon: 'tree',
      items: documentItems,
    };
    const examplesSection: TaskSection = {
      id: 'examples',
      title: 'Examples',
      icon: 'cube',
      items: exampleItems,
    };
    const layoutSection: TaskSection = {
      id: 'layout',
      title: 'Layout',
      icon: 'gear',
      items: layoutItems,
    };

    return [documents, examplesSection, layoutSection];
  });

  return {
    ctx,
    floatingLayout: floating.floatingLayout,
    get layout() {
      return layout;
    },
    set layout(next: Tile) {
      layout = next;
    },
    get activeDocId() {
      return activeDocId;
    },
    get activeDocTitle() {
      return activeDocTitle;
    },
    get selectedPath() {
      return selectedPath;
    },
    get selectedPathLabel() {
      return selectedPathLabel;
    },
    get logEntries() {
      return logEntries;
    },
    get aboutOpen() {
      return aboutOpen;
    },
    get fullscreen() {
      return fullscreen;
    },
    fileMenuItems,
    get menuPanels() {
      return menuPanels;
    },
    get floatingMenuItems() {
      return floating.floatingMenuItems;
    },
    get floatingCount() {
      return floating.floatingCount;
    },
    get openPanelsCount() {
      return openPanelsCount;
    },
    get openDocTabsCount() {
      return openDocTabsCount;
    },
    get canCopySource() {
      return canCopySource;
    },
    get canCopyPath() {
      return canCopyPath;
    },
    get canOpenPlayground() {
      return canOpenPlayground;
    },
    get tasksSections() {
      return tasksSections;
    },
    get tree() {
      return tree;
    },
    createTabs,
    panelIdForLeaf,
    findFloatingWindowForTile: floating.findFloatingWindowForTile,
    handleTabsDrop,
    activateTab,
    toggleFloatTab,
    closeTab,
    floatTab: floating.floatTab,
    closeTabsGroup,
    openRepl,
    copySource,
    openFile,
    onFileClick,
    createTreeNodeDraggable,
    activateDocFromLeaf,
    togglePanel: panels.togglePanel,
    resetLayout,
    toggleFullscreen,
    copyActiveSource,
    copyActivePath,
    openActivePlayground,
    focusWindow: floating.focusWindow,
    dockAllFloating: floating.dockAllFloating,
    closeAllFloating: floating.closeAllFloating,
    openAbout,
    closeAbout,
    disposeDnd() {
      dispose();
    },
    subscribeDragCancel,
    watchFullscreen,
  };
}

export type FreecadWorkspace = ReturnType<typeof createFreecadWorkspace>;
