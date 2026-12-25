import type { Tile } from '#lib/index.js';
import * as STabs from '#lib/tiles/stabs.svelte';

export const FC_TABS_BAR = 'fcTabsBar';
export const FC_TABS_CONTENT = 'fcTabsContent';

export type FcTabsOptions = STabs.Options<
  typeof FC_TABS_BAR,
  typeof FC_TABS_CONTENT
>;

export type CreateFcTabs = (
  tabs: Array<[string, Tile]>,
  id?: string
) => STabs.Tile;

export function bindFcTabs(
  createStabs: (options: FcTabsOptions) => STabs.Tile
): CreateFcTabs {
  return (tabs, id) => {
    const tile = createStabs({
      bar: FC_TABS_BAR,
      content: FC_TABS_CONTENT,
      tabs,
    });
    if (id) {
      tile.id = id;
    }
    return tile;
  };
}

export function createEmptyFcTabs(): STabs.Tile {
  return STabs.create({
    bar: FC_TABS_BAR,
    content: FC_TABS_CONTENT,
    tabs: [],
  });
}
