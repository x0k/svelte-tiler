import { createTileTypeGuard } from '#lib/index.js';
import type * as STabs from '#lib/tiles/stabs.svelte';

import type { CreateFcTabs } from './fc-tabs.ts';
import type { FreecadContext, FreecadTile } from './freecad-context.ts';
import type { FloatingLayoutContext } from './tiles/floating-context.ts';
import type * as Layer from './tiles/layer.svelte';
import * as Window from './tiles/window.svelte';
import {
  containsDocumentLeaf,
  firstDocumentTabs,
  getFloatingTitle,
  isEmptyTabs,
  type DockPosition,
} from './workspace-layout.ts';

export function createFloatingController({
  ctx,
  createTabs,
  getLayerTile,
  placeRootInMain,
  setActiveDocumentTabs,
  log,
}: {
  ctx: FreecadContext;
  createTabs: CreateFcTabs;
  getLayerTile: () => Layer.Tile | undefined;
  placeRootInMain: (incoming: FreecadTile, position: DockPosition) => void;
  setActiveDocumentTabs: (tabsId: string | undefined) => void;
  log: (text: string) => void;
}) {
  let workspaceEl: HTMLDivElement | undefined;
  let nextZ = 100;

  const isWindow = createTileTypeGuard(Window);

  function findFloatingWindowForTile(tileId: string) {
    let current = ctx.getTileById(tileId);
    while (current) {
      if (isWindow(current)) {
        return current;
      }
      current = ctx.getTileParent(current);
    }
    return undefined;
  }

  function findWindowTile(id: string) {
    const layer = getLayerTile();
    if (!layer) return undefined;
    const tile = layer.children.find((child) => child.id === id);
    return tile && isWindow(tile) ? tile : undefined;
  }

  function appendWindowTile(windowTile: Window.Tile) {
    const layer = getLayerTile();
    if (!layer) return;
    layer.children.push(windowTile);
  }

  function removeWindowTile(id: string) {
    const layer = getLayerTile();
    if (!layer) return;
    const index = layer.children.findIndex((child) => child.id === id);
    if (index <= 0) return;
    ctx.removeChildFrom(layer, index);
  }

  function focusWindow(id: string) {
    const win = findWindowTile(id);
    if (!win || win.z === nextZ) return;
    win.z = ++nextZ;
  }

  function moveWindow(id: string, x: number, y: number) {
    const win = findWindowTile(id);
    if (!win) return;
    win.x = x;
    win.y = y;
  }

  function resizeWindow(id: string, width: number, height: number) {
    const win = findWindowTile(id);
    if (!win) return;
    win.width = width;
    win.height = height;
  }

  function getWorkspaceRect() {
    return workspaceEl?.getBoundingClientRect();
  }

  function attachWorkspace(el: HTMLDivElement) {
    workspaceEl = el;
    return () => {
      if (workspaceEl === el) {
        workspaceEl = undefined;
      }
    };
  }

  const floatWindows = $derived.by(() => {
    const layer = getLayerTile();
    if (!layer) return [];
    return layer.children.slice(1).filter(isWindow);
  });

  const floatingMenuItems = $derived(
    floatWindows.map((win) => ({
      id: win.id,
      title: getFloatingTitle(win.children[0]),
    }))
  );

  const floatingCount = $derived(floatWindows.length);

  function floatTab(
    tile: STabs.Tile,
    index: number,
    point?: { x: number; y: number }
  ) {
    if (findFloatingWindowForTile(tile.id)) {
      return;
    }
    const child = tile.children[index];
    const title = tile.titles[index];
    if (!child || title === undefined) return;

    const workspaceRect = getWorkspaceRect();
    const width = workspaceRect
      ? Math.min(460, Math.max(320, workspaceRect.width - 24))
      : 460;
    const height = workspaceRect
      ? Math.min(360, Math.max(220, workspaceRect.height - 24))
      : 360;

    let x = 40 + (floatingCount % 5) * 28;
    let y = 40 + (floatingCount % 5) * 28;
    if (point && workspaceRect) {
      x = point.x - workspaceRect.left - 80;
      y = point.y - workspaceRect.top - 20;
    }
    if (workspaceRect) {
      x = Math.min(Math.max(0, x), Math.max(0, workspaceRect.width - width));
      y = Math.min(Math.max(0, y), Math.max(0, workspaceRect.height - height));
    }

    ctx.removeChildFrom(tile, index);
    const windowTabs = createTabs([[title, child]]);
    const windowTile = Window.create({
      x: Math.round(x),
      y: Math.round(y),
      width,
      height,
      z: ++nextZ,
      children: [windowTabs],
    });
    appendWindowTile(windowTile);
    if (containsDocumentLeaf(child)) {
      setActiveDocumentTabs(windowTabs.id);
    }
    log(`Floated "${title}"`);
  }

  function dockWindow(id: string, position: DockPosition = 'right') {
    const win = findWindowTile(id);
    if (!win) return;
    const tile = win.children[0];
    const title = getFloatingTitle(tile);
    removeWindowTile(id);
    if (!tile || isEmptyTabs(tile)) {
      log(`Closed empty floating window "${title}"`);
      return;
    }
    placeRootInMain(tile as FreecadTile, position);
    if (containsDocumentLeaf(tile)) {
      setActiveDocumentTabs(firstDocumentTabs(tile)?.id);
    }
    log(`Docked "${title}" back to the main window`);
  }

  function dockAllFloating() {
    for (const win of [...floatWindows]) {
      dockWindow(win.id);
    }
  }

  function closeWindow(id: string) {
    const win = findWindowTile(id);
    if (!win) return;
    const title = getFloatingTitle(win.children[0]);
    removeWindowTile(id);
    log(`Closed floating window "${title}"`);
  }

  function closeAllFloating() {
    for (const win of [...floatWindows]) {
      closeWindow(win.id);
    }
  }

  function resetFloating() {
    nextZ = 100;
  }

  const floatingLayout: FloatingLayoutContext = {
    windowTitle: (windowTile) => getFloatingTitle(windowTile.children[0]),
    focusWindow,
    moveWindow,
    resizeWindow,
    dockWindow,
    closeWindow,
    attachWorkspace,
  };

  return {
    floatingLayout,
    get floatingMenuItems() {
      return floatingMenuItems;
    },
    get floatingCount() {
      return floatingCount;
    },
    findFloatingWindowForTile,
    focusWindow,
    dockWindow,
    dockAllFloating,
    closeWindow,
    closeAllFloating,
    floatTab,
    resetFloating,
  };
}
