import { expect, test } from '@playwright/test';

test('opens an async example from the explorer', async ({ page }) => {
  await page.goto('/');

  await page
    .locator('[role=treeitem]', { hasText: 'examples' })
    .first()
    .click();
  await page
    .locator('[role=treeitem]', { hasText: 'dnd.svelte' })
    .first()
    .click();

  await expect(page.locator('.board')).toBeVisible();
  await expect(page.locator('.column')).toHaveCount(2);
});
