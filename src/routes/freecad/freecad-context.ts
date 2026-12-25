import { createDnd, itemType } from '@x0k/svelte-dnd';
import * as platform from '@x0k/svelte-dnd/platforms/dom/core';
import { prepareGhostClone } from '@x0k/svelte-dnd/platforms/dom/ghost';
import { ghost } from '@x0k/svelte-dnd/plugins/ghost';
import {
  clickSuppression,
  pointerSensor,
  selectionLock,
  touchPointer,
} from '@x0k/svelte-dnd/plugins/pointer-sensor';

import {
  TilerContext,
  createTileTargetResolver,
  type Tile,
  type TileDefinitions,
  type TileDnd,
  type TileUnion,
} from '#lib/index.js';
import * as Leaf from '#lib/tiles/leaf.svelte';
import * as Split from '#lib/tiles/split.svelte';
import * as STabs from '#lib/tiles/stabs.svelte';

import * as Layer from './tiles/layer.svelte';
import * as Window from './tiles/window.svelte';
import { containsDocumentLeaf } from './workspace-layout.ts';

export function createFreecadContext({
  getPortalEl,
  onStabsInsert,
}: {
  getPortalEl: () => HTMLDivElement | undefined;
  onStabsInsert: (tile: STabs.Tile) => void;
}) {
  const stabsDefinition = {
    ...STabs,
    onInsert(
      ctx: TilerContext<TileDefinitions, TileDnd>,
      tile: STabs.Tile,
      index: number,
      data: STabs.InsertData
    ) {
      STabs.onInsert(ctx, tile, index, data);
      if (tile.children.some(containsDocumentLeaf)) {
        onStabsInsert(tile);
      }
    },
  };

  const definitions = [Leaf, Split, stabsDefinition, Layer, Window] as const;
  const dndPlatform = {
    ...platform,
    prepareGhostClone,
    rootElement: () => {
      const portal = getPortalEl();
      if (!portal) {
        throw new Error('Portal element is not mounted');
      }
      return portal;
    },
  };

  const ctx = new TilerContext({
    get dnd(): TileDnd {
      return dnd;
    },
    definitions,
  });

  const dnd = createDnd({
    platform: dndPlatform,
    resolveTarget: createTileTargetResolver(ctx),
    itemType: itemType<Tile>(),
    plugins: [
      pointerSensor({
        clickSuppression: clickSuppression(),
        lockSelection: selectionLock(),
        touch: touchPointer(),
      }),
      ghost({
        shouldGhost: (op) =>
          !op.sourceId.startsWith(Window.WINDOW_TITLEBAR_DRAG_ID_PREFIX),
      }),
    ],
  });

  return {
    ctx,
    dnd,
    dispose() {
      dnd[Symbol.dispose]();
    },
  };
}

type FreecadDefinitions = readonly [
  typeof Leaf,
  typeof Split,
  typeof STabs,
  typeof Layer,
  typeof Window,
];
export type FreecadContext = ReturnType<typeof createFreecadContext>['ctx'];
export type FreecadTile = TileUnion<FreecadDefinitions>;
