import { describe, expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page } from 'vitest/browser';

import TileRendererHarness from '../../test/tile-renderer-harness.svelte';

function barTexts(container: HTMLElement): string[] {
  return Array.from(
    container.querySelectorAll('[data-test-bar]'),
    (el) => el.textContent ?? ''
  );
}

describe('TileRenderer', () => {
  test('replaces a root tile with another tile type without reacting in the old instance', async () => {
    const { container } = await render(TileRendererHarness);
    expect(barTexts(container)).toEqual(['First']);

    await page.getByRole('button', { name: 'Split root' }).click();

    await expect.poll(() => barTexts(container)).toEqual(['First', 'Second']);
    expect(container.querySelectorAll('[data-split]').length).toBe(1);
    expect(container.querySelectorAll('[data-test-stabs-content]').length).toBe(
      2
    );

    await page.getByRole('button', { name: 'Replace stabs root' }).click();

    await expect.poll(() => barTexts(container)).toEqual(['Replaced']);
    expect(container.querySelectorAll('[data-split]').length).toBe(0);
  });

  test('replaces a root tile with a new tile of the same type', async () => {
    const { container } = await render(TileRendererHarness);
    expect(barTexts(container)).toEqual(['First']);

    await page.getByRole('button', { name: 'Replace stabs root' }).click();

    await expect.poll(() => barTexts(container)).toEqual(['Replaced']);
    expect(
      container.querySelector('[data-test-stabs-content]')?.textContent
    ).toBe('Replaced');
  });

  test('disposes the registration of a removed tile instance', async () => {
    const { container } = await render(TileRendererHarness);
    const check = page.getByRole('button', {
      name: 'Check initial registration',
    });
    const status = () =>
      container.querySelector('[data-test-initial-registered]')?.textContent;

    await check.click();
    await expect.poll(status).toBe('true');

    await page.getByRole('button', { name: 'Replace stabs root' }).click();
    await expect.poll(() => barTexts(container)).toEqual(['Replaced']);

    await check.click();
    await expect.poll(status).toBe('false');
  });
});
