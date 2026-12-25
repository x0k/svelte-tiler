import { createTileTypeGuard, type Tile } from '#lib/index.js';
import type { Constraint } from '#lib/shared/constraints.js';
import * as Leaf from '#lib/tiles/leaf.svelte';
import * as Split from '#lib/tiles/split.svelte';
import * as STabs from '#lib/tiles/stabs.svelte';

import { isExamplePath } from '../docs-data.ts';
import type { TreeNode } from '../file-tree.ts';
import type { CreateFcTabs } from './fc-tabs.ts';
import * as Layer from './tiles/layer.svelte';

export const panelIds = ['model', 'property', 'tasks', 'report'] as const;
export type PanelId = (typeof panelIds)[number];

export type DockPosition = 'left' | 'right' | 'top' | 'bottom' | 'center';

export type PanelPlacement =
  | { kind: 'tabs'; tabsId: string; index: number }
  | {
      kind: 'split';
      splitId: string;
      index: number;
      weight: number;
      constraints: Constraint[];
    }
  | { kind: 'root' };

export type HiddenPanelRecord = {
  leaf: Leaf.Tile;
  title: string;
  placement: PanelPlacement;
};

export type CreateLeaf = (name: string) => Leaf.Tile;

export const LAYER_TILE_ID = 'fc-layer';
const CHROME_LEAF_ID = 'fc-panel:chrome';
const STATUS_LEAF_ID = 'fc-panel:status';
const DOCUMENT_TABS_ID = 'fc-tabs:document';

const panelLeafIds: Record<PanelId, string> = {
  model: 'fc-panel:model',
  property: 'fc-panel:property',
  tasks: 'fc-panel:tasks',
  report: 'fc-panel:report',
};
const panelLeafNames: Record<PanelId, string> = {
  model: 'model-tree',
  property: 'property',
  tasks: 'tasks',
  report: 'report',
};
const panelTabsIds: Record<PanelId, string> = {
  model: 'fc-tabs:model',
  property: 'fc-tabs:property',
  tasks: 'fc-tabs:tasks',
  report: 'fc-tabs:report',
};

export const panelTitles: Record<PanelId, string> = {
  model: 'Model',
  property: 'Property view',
  tasks: 'Tasks',
  report: 'Report view',
};

export const PANEL_CONSTRAINTS: Constraint[] = [
  { type: 'minSize', unit: 'px', value: 120 },
];
export const MODEL_CONSTRAINTS: Constraint[] = [
  { type: 'minSize', unit: 'px', value: 270 },
  { type: 'minSize', unit: 'weight', value: 0.12 },
];
const PROPERTY_CONSTRAINTS: Constraint[] = [
  { type: 'minSize', unit: 'px', value: 150 },
];
export const SIDE_CONSTRAINTS: Constraint[] = [
  { type: 'minSize', unit: 'px', value: 240 },
  { type: 'minSize', unit: 'weight', value: 0.1 },
];
export const REPORT_CONSTRAINTS: Constraint[] = [
  { type: 'minSize', unit: 'px', value: 128 },
];

export const isLeaf = createTileTypeGuard(Leaf);
export const isSplit = createTileTypeGuard(Split);
export const isStabs = createTileTypeGuard(STabs);
export const isLayer = createTileTypeGuard(Layer);

function isPanelLeafName(name: string) {
  return (
    name === 'chrome' ||
    name === 'status' ||
    panelIds.some((id) => panelLeafNames[id] === name)
  );
}

export function panelIdForLeaf(tile: Tile): PanelId | undefined {
  if (!isLeaf(tile)) return undefined;
  return panelIds.find(
    (id) => tile.id === panelLeafIds[id] || tile.name === panelLeafNames[id]
  );
}

export function containsDocumentLeaf(tile: Tile): boolean {
  if (isLeaf(tile)) {
    return !isPanelLeafName(tile.name);
  }
  return tile.children.some(containsDocumentLeaf);
}

export function containsPanelLeaf(tile: Tile): boolean {
  if (isLeaf(tile)) {
    return panelIdForLeaf(tile) !== undefined;
  }
  return tile.children.some(containsPanelLeaf);
}

export type TabsKind = 'document' | 'panel';

export function tabsKind(tile: STabs.Tile): TabsKind | 'mixed' | undefined {
  let kind: TabsKind | undefined;
  for (const child of tile.children) {
    const hasDocument = containsDocumentLeaf(child);
    const hasPanel = containsPanelLeaf(child);
    if (hasDocument && hasPanel) return 'mixed';
    const childKind = hasDocument ? 'document' : hasPanel ? 'panel' : undefined;
    if (!childKind) continue;
    if (kind && kind !== childKind) return 'mixed';
    kind = childKind;
  }
  return kind;
}

export function canTabifyTabs(
  target: STabs.Tile,
  incoming: STabs.Tile
): boolean {
  const targetKind = tabsKind(target);
  const incomingKind = tabsKind(incoming);
  if (targetKind === 'mixed' || incomingKind === 'mixed') return false;
  if (!targetKind) return true;
  return targetKind === incomingKind;
}

export function panelLeafId(panelId: PanelId) {
  return panelLeafIds[panelId];
}

export function createPanelLeaf(
  createLeaf: CreateLeaf,
  panelId: PanelId
): Leaf.Tile {
  const leaf = createLeaf(panelLeafNames[panelId]);
  leaf.id = panelLeafIds[panelId];
  return leaf;
}

export function createFileLeaf(createLeaf: CreateLeaf, path: string) {
  const tile = isExamplePath(path)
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
  tile.id = path;
  return tile;
}

export function createDefaultLayout(
  createLeaf: CreateLeaf,
  createTabs: CreateFcTabs
) {
  const createPanelTabs = (panelId: PanelId) =>
    createTabs(
      [[panelTitles[panelId], createPanelLeaf(createLeaf, panelId)]],
      panelTabsIds[panelId]
    );
  const modelTabs = createPanelTabs('model');
  const propertyTabs = createPanelTabs('property');
  const tasksTabs = createPanelTabs('tasks');
  const reportTabs = createPanelTabs('report');
  const documentTabs = createTabs(
    [['README.md', createFileLeaf(createLeaf, './README.md')]],
    DOCUMENT_TABS_ID
  );
  const leftColumn = Split.create({
    direction: 'column',
    gapPx: 3,
    children: [
      {
        tile: modelTabs,
        weight: 0.56,
      },
      {
        tile: propertyTabs,
        weight: 0.44,
        constraints: [...PROPERTY_CONSTRAINTS],
      },
    ],
  });
  const rightColumn = Split.create({
    direction: 'column',
    gapPx: 3,
    children: [
      {
        tile: tasksTabs,
        weight: 0.62,
        constraints: [...PANEL_CONSTRAINTS],
      },
      {
        tile: reportTabs,
        weight: 0.38,
        constraints: [...REPORT_CONSTRAINTS],
      },
    ],
  });
  const workspace = Split.create({
    direction: 'row',
    gapPx: 3,
    children: [
      {
        tile: leftColumn,
        weight: 0.36,
        constraints: [...MODEL_CONSTRAINTS],
      },
      {
        tile: documentTabs,
        weight: 1,
      },
      {
        tile: rightColumn,
        weight: 0.34,
        constraints: [...SIDE_CONSTRAINTS],
      },
    ],
  });
  const layer = Layer.create({
    id: LAYER_TILE_ID,
    children: [workspace],
  });
  const chrome = createLeaf('chrome');
  chrome.id = CHROME_LEAF_ID;
  const status = createLeaf('status');
  status.id = STATUS_LEAF_ID;
  const root = Split.create({
    direction: 'column',
    gapPx: 0,
    children: [
      { tile: chrome, weight: 0.08 },
      { tile: layer, weight: 1 },
      { tile: status, weight: 0.03 },
    ],
  });
  return { root, documentTabs };
}

export function isEmptyTabs(tile: Tile | undefined): tile is STabs.Tile {
  return tile !== undefined && isStabs(tile) && tile.children.length === 0;
}

export function firstDocumentTabs(
  tile: Tile | undefined
): STabs.Tile | undefined {
  if (!tile) return undefined;
  if (isStabs(tile) && tabsKind(tile) === 'document') {
    return tile;
  }
  for (const child of tile.children) {
    const found = firstDocumentTabs(child);
    if (found) return found;
  }
  return undefined;
}

export function getFloatingTitle(tile: Tile | undefined) {
  if (!tile) return 'Panel';
  if (isStabs(tile)) {
    const index =
      tile.children[tile.selectedTab] !== undefined ? tile.selectedTab : 0;
    return tile.titles[index] ?? 'Panel';
  }
  if (isSplit(tile)) return 'Panel group';
  return 'Panel';
}

export function tabsFromTreeNode(
  node: TreeNode,
  createLeaf: CreateLeaf
): Array<[string, Tile]> {
  if (node.type === 'file') {
    return [[node.name, createFileLeaf(createLeaf, node.path)]];
  }
  return node.children.flatMap((child) => tabsFromTreeNode(child, createLeaf));
}
