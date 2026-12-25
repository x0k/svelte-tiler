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

  const sidebarBox = await page.locator('.sidebar').boundingBox();
  const linkBox = await link.boundingBox();
  if (!sidebarBox || !linkBox)
    throw new Error('Sidebar or FreeCAD link is hidden');
  expect(linkBox.y).toBeGreaterThan(sidebarBox.y + sidebarBox.height - 80);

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

test('keeps the GitHub link at the bottom of the sidebar', async ({ page }) => {
  await page.goto('/');

  const github = page.getByRole('link', { name: 'GitHub repository' });
  await expect(github).toBeVisible();

  const sidebarBox = await page.locator('.sidebar').boundingBox();
  const linkBox = await github.boundingBox();
  if (!sidebarBox || !linkBox)
    throw new Error('Sidebar or GitHub link is hidden');
  expect(linkBox.y).toBeGreaterThan(sidebarBox.y + sidebarBox.height - 45);
});
