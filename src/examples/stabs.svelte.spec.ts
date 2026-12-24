import { describe, expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';

import Stabs from './stabs.svelte';

async function dragOnto(
  source: Element,
  target: Element,
  position: { x: number; y: number }
) {
  await userEvent.dragAndDrop(source, target, {
    targetPosition: position,
  } as never);
}

describe('stabs example', () => {
  test('swaps tabs when one tab is dropped on another', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const tabs = () => swapBar.querySelectorAll('[role="tab"]');
    const toto = tabs()[0] as HTMLElement;
    const titi = tabs()[2] as HTMLElement;
    expect(toto).toHaveTextContent('Toto');
    expect(titi).toHaveTextContent('Titi');

    await userEvent.dragAndDrop(toto, titi);

    await expect
      .poll(() => [...tabs()].map((tab) => tab.textContent))
      .toEqual(['Titi', 'Tata', 'Toto']);

    // Adjacent swap in the opposite direction.
    await userEvent.dragAndDrop(
      tabs()[2] as HTMLElement,
      tabs()[1] as HTMLElement
    );

    await expect
      .poll(() => [...tabs()].map((tab) => tab.textContent))
      .toEqual(['Titi', 'Toto', 'Tata']);
  });

  test('reorders tabs within the sortable bar', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    expect(sortableTabs()).toEqual(['Foo', 'Bar', 'Baz']);

    await userEvent.dragAndDrop(
      sortableBar.querySelector('[role="tab"]')!,
      sortableBar.querySelectorAll('[role="tab"]')[1]
    );

    await expect.poll(sortableTabs).toEqual(['Bar', 'Foo', 'Baz']);
  });

  test('shows an insertion marker between sortable tabs while dragging', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const tabs = sortableBar.querySelectorAll<HTMLElement>('[role="tab"]');
    const source = tabs[0];
    const target = tabs[1];

    await userEvent.pointer([
      { target: source, coords: { x: 20, y: 15 }, keys: '[MouseLeft>]' },
      { target, coords: { x: 4, y: 15 } },
    ]);
    try {
      await expect
        .poll(() => target.getAttribute('data-indicator'))
        .toBe('before');
      expect(getComputedStyle(target).outlineStyle).toBe('none');
      expect(getComputedStyle(target, '::after')).toMatchObject({
        content: '""',
        width: '2px',
      });
    } finally {
      await userEvent.pointer('[/MouseLeft]');
    }
  });

  test('moves a tab from the sortable bar to the swap bar', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const swapTabs = () =>
      [...swapBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );

    await dragOnto(
      sortableBar.querySelector('[role="tab"]')!,
      swapBar.querySelectorAll('[role="tab"]')[1],
      { x: 4, y: 20 }
    );

    await expect.poll(sortableTabs).toEqual(['Bar', 'Baz']);
    await expect.poll(swapTabs).toEqual(['Toto', 'Foo', 'Tata', 'Titi']);
  });

  test('moves a tab from the swap bar to the sortable bar', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const swapTabs = () =>
      [...swapBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );

    await dragOnto(
      swapBar.querySelector('[role="tab"]')!,
      sortableBar.querySelectorAll('[role="tab"]')[1],
      { x: 4, y: 20 }
    );

    await expect.poll(sortableTabs).toEqual(['Foo', 'Toto', 'Bar', 'Baz']);
    await expect.poll(swapTabs).toEqual(['Tata', 'Titi']);
  });

  test('appends a tab dropped on the trailing space of its bar', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );

    await userEvent.dragAndDrop(
      sortableBar.querySelector('[role="tab"]')!,
      sortableBar.querySelector('.tabs-bar-space')!
    );

    await expect.poll(sortableTabs).toEqual(['Bar', 'Baz', 'Foo']);
  });

  test('appends a foreign tab dropped on another bar’s trailing space', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const swapTabs = () =>
      [...swapBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );

    await userEvent.dragAndDrop(
      sortableBar.querySelector('[role="tab"]')!,
      swapBar.querySelector('.tabs-bar-space')!
    );

    await expect.poll(sortableTabs).toEqual(['Bar', 'Baz']);
    await expect.poll(swapTabs).toEqual(['Toto', 'Tata', 'Titi', 'Foo']);
  });

  test('inserts a tab dropped on content into the current tile', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const swapTabs = () =>
      [...swapBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const swapContent = swapBar.parentElement!.querySelector<HTMLElement>(
      '[data-tabs-content]'
    )!;
    const rect = swapContent.getBoundingClientRect();

    await dragOnto(sortableBar.querySelector('[role="tab"]')!, swapContent, {
      x: rect.width / 2,
      y: rect.height / 2,
    });

    await expect.poll(sortableTabs).toEqual(['Bar', 'Baz']);
    await expect.poll(swapTabs).toEqual(['Toto', 'Tata', 'Titi', 'Foo']);
    await expect.poll(() => swapContent.textContent).toBe('Foo');
  });

  test('selects a tab dropped on its own content', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const swapTabs = () =>
      [...swapBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const swapContent = swapBar.parentElement!.querySelector<HTMLElement>(
      '[data-tabs-content]'
    )!;
    const rect = swapContent.getBoundingClientRect();

    await dragOnto(swapBar.querySelectorAll('[role="tab"]')[2]!, swapContent, {
      x: rect.width / 2,
      y: rect.height / 2,
    });

    await expect.poll(swapTabs).toEqual(['Toto', 'Tata', 'Titi']);
    await expect.poll(() => swapContent.textContent).toBe('Titi');
  });

  test('keeps a lone tab dropped on its own content', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const content = sortableBar.parentElement!.querySelector<HTMLElement>(
      '[data-tabs-content]'
    )!;
    const trailing = swapBar.querySelector('.tabs-bar-space')!;

    for (let remaining = 2; remaining >= 1; remaining--) {
      await dragOnto(sortableBar.querySelector('[role="tab"]')!, trailing, {
        x: 10,
        y: 10,
      });
      await expect
        .poll(() => sortableBar.querySelectorAll('[role="tab"]').length)
        .toBe(remaining);
    }
    await expect.poll(sortableTabs).toEqual(['Baz']);

    const tab = sortableBar.querySelector<HTMLElement>('[role="tab"]')!;
    const tabRect = tab.getBoundingClientRect();
    const contentRect = content.getBoundingClientRect();
    await userEvent.pointer([
      {
        target: tab,
        coords: {
          x: tabRect.width / 2,
          y: tabRect.height / 2,
        },
        keys: '[MouseLeft>]',
      },
      {
        target: content,
        coords: {
          x: contentRect.width / 2,
          y: contentRect.height / 2,
        },
      },
    ]);
    try {
      await expect.poll(() => content.getAttribute('data-over')).toBe('true');
    } finally {
      await userEvent.pointer('[/MouseLeft]');
    }

    await expect.poll(sortableTabs).toEqual(['Baz']);
    await expect.poll(() => content.textContent).toBe('Baz');
  });

  test('accepts a tab when a bar has no tabs', async () => {
    const { container } = await render(Stabs);
    container.classList.add('example');

    const sortableBar = container.querySelector(
      '[aria-label="Sortable tabs"]'
    )!;
    const swapBar = container.querySelector('[aria-label="Swap tabs"]')!;
    const sortableTabs = () =>
      [...sortableBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );
    const swapTabs = () =>
      [...swapBar.querySelectorAll('[role="tab"]')].map(
        (tab) => tab.textContent
      );

    for (let remaining = 2; remaining >= 0; remaining--) {
      await dragOnto(
        sortableBar.querySelector('[role="tab"]')!,
        swapBar.querySelector('[role="tab"]')!,
        { x: 4, y: 20 }
      );
      await expect
        .poll(() => sortableBar.querySelectorAll('[role="tab"]').length)
        .toBe(remaining);
    }

    const sortableContent = () =>
      sortableBar.parentElement!.querySelector('[data-tabs-content]')!;
    expect(sortableBar).toHaveTextContent('Drop tabs here');
    expect(sortableContent()).toHaveTextContent('No tabs');

    await userEvent.dragAndDrop(
      swapBar.querySelector('[role="tab"]')!,
      sortableBar.querySelector('.tabs-bar-space')!
    );

    await expect.poll(sortableTabs).toEqual(['Baz']);
    await expect.poll(swapTabs).toEqual(['Bar', 'Foo', 'Toto', 'Tata', 'Titi']);
    await expect.poll(() => sortableContent().textContent).toBe('Baz');
  });
});
