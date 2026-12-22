import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import TabsLayoutHarness from '../../test/tabs-layout-harness.svelte';
import TabsExample from './tabs.svelte';

describe('tabs example drag & drop', () => {
  test('moves a tab when its header is dragged onto another header', async () => {
    const { container } = await render(TabsExample);
    // The example's styles are scoped under `.example` (the wrapper the
    // demo page provides); without it headers are full-width blocks and
    // hit-testing degenerates. Container is only used for this styling
    // context — all queries and interactions go through locators.
    container.classList.add('example');

    const tabs = page.getByRole('tab');
    const foo = page.getByRole('tab', { name: 'Foo' });
    const baz = page.getByRole('tab', { name: 'Baz' });

    await expect.element(tabs.nth(0)).toHaveTextContent('Foo');
    await expect.element(tabs.nth(1)).toHaveTextContent('Bar');
    await expect.element(tabs.nth(2)).toHaveTextContent('Baz');

    await userEvent.dragAndDrop(foo, baz);

    await expect.element(tabs.nth(0)).toHaveTextContent('Bar');
    await expect.element(tabs.nth(1)).toHaveTextContent('Baz');
    await expect.element(tabs.last()).toHaveTextContent('Foo');
  });

  test('keeps working after the bound layout is replaced with the same tile type', async () => {
    const { container } = await render(TabsLayoutHarness);
    container.classList.add('example');

    await page.getByRole('button', { name: 'Replace layout' }).click();

    const tabs = page.getByRole('tab');
    const foo = page.getByRole('tab', { name: 'Foo' });
    const baz = page.getByRole('tab', { name: 'Baz' });

    await expect.element(tabs.nth(0)).toHaveTextContent('Foo');
    await expect.element(tabs.nth(1)).toHaveTextContent('Bar');
    await expect.element(tabs.nth(2)).toHaveTextContent('Baz');

    await userEvent.dragAndDrop(foo, baz);

    await expect.element(tabs.nth(0)).toHaveTextContent('Bar');
    await expect.element(tabs.nth(1)).toHaveTextContent('Baz');
    await expect.element(tabs.last()).toHaveTextContent('Foo');
  });
});
