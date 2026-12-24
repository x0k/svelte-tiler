export const DEFAULT_EDGE_RATIO = 0.1;

export type Direction = 'row' | 'column';

export type EdgePart = 'start' | 'center' | 'end';

export function getEdgePart(
  a: number,
  b: number,
  x: number,
  ratio: number
): EdgePart | undefined {
  if (x < a || x > b) {
    return undefined;
  }
  x -= a;
  const len = b - a;
  const start = len * ratio;
  if (x < start) {
    return 'start';
  }
  const end = len * (1 - ratio);
  if (x > end) {
    return 'end';
  }
  return 'center';
}

export interface RectBounds {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

export function getRectParts(
  rect: RectBounds,
  x: number,
  y: number,
  ratio: number
) {
  return {
    hpart: getEdgePart(rect.left, rect.right, x, ratio),
    vpart: getEdgePart(rect.top, rect.bottom, y, ratio),
  };
}
