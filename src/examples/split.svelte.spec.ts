import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import SplitHarness from '../../test/split-harness.svelte';

function weights(container: HTMLElement): number[] {
  return Array.from(
    container.querySelectorAll<HTMLElement>('[data-split-item]')
  ).map((item) => Number.parseFloat(item.style.getPropertyValue('--grow')));
}

async function dragResizer(container: HTMLElement, index: number, dx: number) {
  const split = container.querySelector<HTMLElement>('[data-split]')!;
  const resizer = container.querySelectorAll<HTMLElement>(
    '[data-split-resizer]'
  )[index]!;
  const splitRect = split.getBoundingClientRect();
  const resizerRect = resizer.getBoundingClientRect();
  const resizerCenterX = resizerRect.left + resizerRect.width / 2;
  const targetX = Math.min(
    Math.max(resizerCenterX + dx, splitRect.left + 1),
    splitRect.right - 1
  );
  await userEvent.dragAndDrop(resizer, split, {
    targetPosition: {
      x: targetX - splitRect.left,
      y: splitRect.height / 2,
    },
  } as never);
}

describe('split resizer', () => {
  test('drags a resizer and adjusts adjacent weights', async () => {
    const { container } = await render(SplitHarness);
    await expect.poll(() => weights(container)).toEqual([1, 1, 1]);

    await dragResizer(container, 0, 60);

    await expect.poll(() => weights(container)[0]).toBeGreaterThan(1);
    await expect.poll(() => weights(container)[1]).toBeLessThan(1);
  });

  test('keeps resizer entities working after inserting and removing a child', async () => {
    const { container } = await render(SplitHarness);
    await expect.poll(() => weights(container)).toEqual([1, 1, 1]);

    await page.getByRole('button', { name: 'Insert first' }).click();
    await expect.poll(() => weights(container)).toEqual([1, 1, 1, 1]);

    // The former index-2 child is now at index 3; its resizer must target
    // the last boundary rather than a stale index.
    await dragResizer(container, 2, 60);
    await expect.poll(() => weights(container)[2]).toBeGreaterThan(1);
    await expect.poll(() => weights(container)[3]).toBeLessThan(1);

    await page.getByRole('button', { name: 'Remove first' }).click();
    await expect.poll(() => weights(container).length).toBe(3);
    const before = weights(container);

    // The last child moved back to index 2; its resizer targets the last
    // boundary again.
    await dragResizer(container, 1, 60);
    await expect.poll(() => weights(container)[1]).toBeGreaterThan(before[1]);
    await expect.poll(() => weights(container)[2]).toBeLessThan(before[2]);
  });
});
