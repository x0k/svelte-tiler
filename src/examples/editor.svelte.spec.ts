import { describe, expect, test } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { page, userEvent } from 'vitest/browser';

import Editor from './editor.svelte';

async function dragOnto(
  source: Element,
  target: Element,
  position: { x: number; y: number }
) {
  // Vitest's `UserEventDragAndDropOptions` omits Playwright's `targetPosition`.
  await userEvent.dragAndDrop(source, target, {
    targetPosition: position,
  } as never);
}

describe('editor example', () => {
  test('new file button creates a tab', async () => {
    const { container } = await render(Editor);
    container.classList.add('example');

    const newFile = page.getByRole('button', { name: /new file/i });
    await expect.element(newFile).toBeInTheDocument();

    await newFile.click();

    await expect.element(page.getByRole('tab')).toBeInTheDocument();
    await expect
      .element(page.getByRole('tab', { name: /file \(0\)/i }))
      .toBeInTheDocument();
  });

  test('splits a pane when its last tab is dropped on another pane edge', async () => {
    const { container } = await render(Editor);
    container.classList.add('example');

    await page.getByRole('button', { name: /new file/i }).click();
    const addButton = container.querySelector<HTMLButtonElement>(
      '[data-tabs-actions] button'
    )!;
    await userEvent.click(addButton);
    await expect.poll(() => page.getByRole('tab').elements().length).toBe(2);

    const handles = () =>
      container.querySelectorAll('[data-tabs-header] > :first-child');
    const contents = () => container.querySelectorAll('[data-tabs-content]');

    // Split the root tabs: drag the second tab to the right content edge.
    const rootContent = contents()[0];
    const rect = rootContent.getBoundingClientRect();
    await dragOnto(handles()[1], rootContent, {
      x: rect.width - 4,
      y: rect.height / 2,
    });
    await expect.poll(() => contents().length).toBe(2);

    // Drag the last tab out of the left pane onto the left edge of the right
    // pane. Removing it will reflow the right pane to full width once Svelte
    // flushes; the drop must still use the pre-removal edge geometry.
    const leftContent = contents()[0];
    const rightContent = contents()[1];
    const rightRect = rightContent.getBoundingClientRect();
    await dragOnto(handles()[0], rightContent, {
      x: 4,
      y: rightRect.height / 2,
    });
    await expect.poll(() => contents().length).toBe(2);
    // The left pane's tab was moved into a newly created pane (its previous
    // content must be gone), rather than staying untouched or being inserted
    // into the right pane.
    expect(leftContent.isConnected).toBe(false);
    expect(contents()[0]).not.toBe(leftContent);
    expect(contents().length).toBe(2);
  });

  test("keeps a nested pane's lone tab when dropped on its own content", async () => {
    const { container } = await render(Editor);
    container.classList.add('example');

    await page.getByRole('button', { name: /new file/i }).click();
    const addButton = container.querySelector<HTMLButtonElement>(
      '[data-tabs-actions] button'
    )!;
    await userEvent.click(addButton);
    await expect.poll(() => page.getByRole('tab').elements().length).toBe(2);

    const contents = () => container.querySelectorAll('[data-tabs-content]');
    const handles = () =>
      container.querySelectorAll('[data-tabs-header] > :first-child');
    const rootContent = contents()[0];
    const rootRect = rootContent.getBoundingClientRect();
    await dragOnto(handles()[1], rootContent, {
      x: rootRect.width - 4,
      y: rootRect.height / 2,
    });
    await expect.poll(() => contents().length).toBe(2);

    const leftContent = contents()[0];
    const leftTabHandle = leftContent
      .closest('[data-stabs]')!
      .querySelector<HTMLElement>('[role="tab"] > :first-child')!;
    const tabRect = leftTabHandle.getBoundingClientRect();
    const contentRect = leftContent.getBoundingClientRect();
    await userEvent.pointer([
      {
        target: leftTabHandle,
        coords: {
          x: tabRect.width / 2,
          y: tabRect.height / 2,
        },
        keys: '[MouseLeft>]',
      },
      {
        target: leftContent,
        coords: {
          x: contentRect.width / 2,
          y: contentRect.height / 2,
        },
      },
    ]);
    try {
      await expect
        .poll(() => leftContent.getAttribute('data-over'))
        .toBe('true');
    } finally {
      await userEvent.pointer('[/MouseLeft]');
    }

    await expect.poll(() => contents().length).toBe(2);
    await expect
      .poll(() => container.querySelectorAll('[role="tab"]').length)
      .toBe(2);
  });

  test('removes a nested pane whose lone tab is dropped on its own content edge', async () => {
    const { container } = await render(Editor);
    container.classList.add('example');

    await page.getByRole('button', { name: /new file/i }).click();
    const addButton = container.querySelector<HTMLButtonElement>(
      '[data-tabs-actions] button'
    )!;
    await userEvent.click(addButton);
    await expect.poll(() => page.getByRole('tab').elements().length).toBe(2);

    const contents = () => container.querySelectorAll('[data-tabs-content]');
    const handles = () =>
      container.querySelectorAll('[data-tabs-header] > :first-child');
    const rootContent = contents()[0];
    const rootRect = rootContent.getBoundingClientRect();
    await dragOnto(handles()[1], rootContent, {
      x: rootRect.width - 4,
      y: rootRect.height / 2,
    });
    await expect.poll(() => contents().length).toBe(2);

    const leftContent = contents()[0];
    const leftPane = leftContent.closest('[data-stabs]')!;
    const leftHandle = leftPane.querySelector<HTMLElement>(
      '[data-tabs-header] > :first-child'
    )!;
    const leftRect = leftContent.getBoundingClientRect();
    await dragOnto(leftHandle, leftContent, {
      x: leftRect.width - 4,
      y: leftRect.height / 2,
    });

    await expect.poll(() => contents().length).toBe(2);
    await expect
      .poll(() => container.querySelectorAll('[role="tab"]').length)
      .toBe(2);
    await expect.poll(() => leftContent.isConnected).toBe(false);
    await expect
      .poll(() => container.querySelectorAll('[data-split]').length)
      .toBe(1);
  });

  test('collapses a pane whose lone tab is dropped on its own content edge', async () => {
    const { container } = await render(Editor);
    container.classList.add('example');

    await page.getByRole('button', { name: /new file/i }).click();
    await expect.poll(() => page.getByRole('tab').elements().length).toBe(1);

    const content = container.querySelector<HTMLElement>(
      '[data-tabs-content]'
    )!;
    const handle = container.querySelector<HTMLElement>(
      '[data-tabs-header] > :first-child'
    )!;
    const rect = content.getBoundingClientRect();
    await dragOnto(handle, content, {
      x: rect.width - 4,
      y: rect.height / 2,
    });

    await expect
      .poll(() => container.querySelectorAll('[data-split]').length)
      .toBe(0);
    await expect
      .poll(() => container.querySelectorAll('[data-tabs-content]').length)
      .toBe(1);
    await expect
      .poll(() => container.querySelectorAll('[role="tab"]').length)
      .toBe(1);
  });
});
