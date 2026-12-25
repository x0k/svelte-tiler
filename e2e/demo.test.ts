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

test('navigates from the sidebar to the FreeCAD view', async ({ page }) => {
  await page.goto('/');

  const link = page.getByRole('link', { name: 'FreeCAD' });
  await expect(link).toBeVisible();

  await link.click();

  await expect(page).toHaveURL(/\/freecad$/);
  await expect(page.locator('.fc-app')).toBeVisible();
});

test('collapses the explorer tree from the header action', async ({ page }) => {
  await page.goto('/');

  const collapseAll = page.getByRole('button', { name: 'Collapse all' });
  await expect(collapseAll).toBeDisabled();

  await page
    .locator('[role=treeitem]', { hasText: 'examples' })
    .first()
    .click();
  await expect(
    page.locator('[role=treeitem]', { hasText: 'dnd.svelte' }).first()
  ).toBeVisible();
  await expect(collapseAll).toBeEnabled();

  await collapseAll.click();
  await expect(
    page.locator('[role=treeitem]', { hasText: 'dnd.svelte' }).first()
  ).toHaveCount(0);
  await expect(collapseAll).toBeDisabled();
});
