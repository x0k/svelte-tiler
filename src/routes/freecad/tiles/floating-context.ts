import { createContext } from 'svelte';

import type { DockPosition } from '../workspace-layout.ts';
import type { Tile as WindowTile } from './window.svelte';

export type FloatingLayoutContext = {
  windowTitle: (windowTile: WindowTile) => string;
  focusWindow: (id: string) => void;
  moveWindow: (id: string, x: number, y: number) => void;
  resizeWindow: (id: string, width: number, height: number) => void;
  dockWindow: (id: string, position?: DockPosition) => void;
  closeWindow: (id: string) => void;
  attachWorkspace: (el: HTMLDivElement) => () => void;
};

export const [getFloatingLayoutContext, setFloatingLayoutContext] =
  createContext<FloatingLayoutContext>();
