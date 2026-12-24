import { describe, expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';

import DropOverlayHarness from '../../../test/drop-overlay-harness.svelte';

describe('DropOverlay', () => {
  test('prefers the deeper tile over a higher-priority outer overlay', async () => {
    const { container } = await render(DropOverlayHarness, {
      innerRejects: false,
      innerPriority: 0,
      outerPriority: 100,
    });

    const source = container.querySelector('.source')!;
    const target = container.querySelector('.zone.inner')!;

    await userEvent.dragAndDrop(source, target);

    await expect
      .poll(() => container.querySelector('[data-dropped]')?.textContent)
      .toBe('inner');
    expect(container.querySelector('[data-normalized]')?.textContent).toMatch(
      /^0\.\d{2},0\.\d{2}$/
    );
  });

  test('falls through to an outer overlay when the inner resolver rejects', async () => {
    const { container } = await render(DropOverlayHarness, {
      innerRejects: true,
      outerPriority: 0,
    });

    const source = container.querySelector('.source')!;
    const target = container.querySelector('.zone.inner')!;

    await userEvent.dragAndDrop(source, target);

    await expect
      .poll(() => container.querySelector('[data-dropped]')?.textContent)
      .toBe('outer');
  });

  test('does not claim a custom-resolved hit outside the overlay rect', async () => {
    const { container } = await render(DropOverlayHarness, {
      outerPriority: 0,
    });

    const source = container.querySelector('.source')!;
    const outside = container.querySelector('.outside')!;

    await userEvent.dragAndDrop(source, outside);

    expect(container.querySelector('[data-dropped]')?.textContent).toBe('');
  });
});
