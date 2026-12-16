import { describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-svelte';

import Editor from './editor.svelte';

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
});
