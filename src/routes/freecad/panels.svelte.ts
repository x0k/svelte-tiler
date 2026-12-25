import type { CreateFcTabs } from './fc-tabs.ts';
import type { FreecadContext, FreecadTile } from './freecad-context.ts';
import {
  canTabifyTabs,
  createPanelLeaf,
  isLeaf,
  isSplit,
  isStabs,
  panelLeafId,
  panelTitles,
  type CreateLeaf,
  type DockPosition,
  type HiddenPanelRecord,
  type PanelId,
  type PanelPlacement,
} from './workspace-layout.ts';

export function createPanelsController({
  ctx,
  createLeaf,
  createTabs,
  placeRootInMain,
  log,
}: {
  ctx: FreecadContext;
  createLeaf: CreateLeaf;
  createTabs: CreateFcTabs;
  placeRootInMain: (incoming: FreecadTile, position: DockPosition) => void;
  log: (text: string) => void;
}) {
  let hiddenPanels = new Map<PanelId, HiddenPanelRecord>();

  function hidePanel(panelId: PanelId) {
    const leafId = panelLeafId(panelId);
    const leaf = ctx.getTileById(leafId);
    if (!leaf || !isLeaf(leaf)) return;
    const tabs = ctx.getTileParent(leaf);
    if (!tabs || !isStabs(tabs)) return;
    const index = tabs.children.findIndex((child) => child.id === leaf.id);
    if (index < 0) return;
    const title = tabs.titles[index] ?? panelTitles[panelId];

    let placement: PanelPlacement;
    if (tabs.children.length > 1) {
      placement = { kind: 'tabs', tabsId: tabs.id, index };
    } else {
      const split = ctx.getTileParent(tabs);
      if (split && isSplit(split)) {
        const splitIndex = split.children.findIndex(
          (child) => child.id === tabs.id
        );
        placement = {
          kind: 'split',
          splitId: split.id,
          index: Math.max(0, splitIndex),
          weight: split.weights[splitIndex] ?? 1,
          constraints: [...(split.constraints[splitIndex] ?? [])],
        };
      } else {
        placement = { kind: 'root' };
      }
    }

    hiddenPanels.set(panelId, { leaf, title, placement });
    if (tabs.children.length > 1) {
      ctx.removeChildFrom(tabs, index);
    } else {
      ctx.remove(tabs);
    }
    log(`Hid panel "${panelTitles[panelId]}"`);
  }

  function showPanel(panelId: PanelId) {
    if (ctx.getTileById(panelLeafId(panelId))) return;
    const hidden = hiddenPanels.get(panelId);
    hiddenPanels.delete(panelId);
    const leaf = hidden?.leaf ?? createPanelLeaf(createLeaf, panelId);
    const title = hidden?.title ?? panelTitles[panelId];
    const placement = hidden?.placement;
    const tabsGroup = createTabs([[title, leaf]]);

    if (placement?.kind === 'tabs') {
      const tabs = ctx.getTileById(placement.tabsId);
      if (tabs && isStabs(tabs) && canTabifyTabs(tabs, tabsGroup)) {
        const index = Math.min(placement.index, tabs.children.length);
        ctx.insertInto(tabs, index, {
          titles: [title],
          children: [leaf],
        });
        log(`Showed panel "${panelTitles[panelId]}"`);
        return;
      }
    }

    if (placement?.kind === 'split') {
      const split = ctx.getTileById(placement.splitId);
      if (split && isSplit(split)) {
        const index = Math.min(placement.index, split.children.length);
        ctx.insertIntoTile(split.id, 'split', index, {
          children: [tabsGroup],
          weights: [placement.weight],
          constraints: [placement.constraints],
        });
        log(`Showed panel "${panelTitles[panelId]}"`);
        return;
      }
    }

    placeRootInMain(
      tabsGroup,
      panelId === 'model' || panelId === 'property'
        ? 'left'
        : panelId === 'report'
          ? 'bottom'
          : 'right'
    );
    log(`Showed panel "${panelTitles[panelId]}"`);
  }

  function togglePanel(panelId: PanelId) {
    if (ctx.getTileById(panelLeafId(panelId))) {
      hidePanel(panelId);
    } else {
      showPanel(panelId);
    }
  }

  function resetPanels() {
    hiddenPanels = new Map();
  }

  return {
    hidePanel,
    showPanel,
    togglePanel,
    resetPanels,
  };
}
