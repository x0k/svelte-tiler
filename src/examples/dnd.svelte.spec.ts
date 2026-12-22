import { describe, expect, test } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import DndExample from './dnd.svelte';

describe('dnd example', () => {
  test('moves an item between columns', async () => {
    const { container } = await render(DndExample);
    const columns = container.querySelectorAll<HTMLElement>('.column');
    const first = columns[0].querySelector<HTMLElement>('[data-id="1"]')!;

    await userEvent.dragAndDrop(first, columns[1]);
    await expect
      .poll(() => columns[1].querySelector('[data-id="1"]'))
      .not.toBeNull();
    expect(columns[0].querySelector('[data-id="1"]')).toBeNull();

    const moved = columns[1].querySelector<HTMLElement>('[data-id="1"]')!;
    await userEvent.dragAndDrop(moved, columns[0]);
    await expect
      .poll(() => columns[0].querySelector('[data-id="1"]'))
      .not.toBeNull();
    expect(columns[1].querySelector('[data-id="1"]')).toBeNull();
  });
});
