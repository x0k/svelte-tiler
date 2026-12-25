import { expect, test } from '@playwright/test';

test('renders the FreeCAD-style docs workspace', async ({ page }) => {
  await page.goto('/freecad');

  await expect(page.locator('.fc-app > [data-split]')).toHaveCount(1);
  await expect(page.locator('.fc-tiler-surface')).toHaveCount(0);
  await expect(page.locator('.fc-toolbar')).toHaveCount(0);
  await expect(page.locator('.fc-model-tree')).toBeVisible();
  await expect(page.locator('.fc-model-tree')).toContainText('README.md');
  await expect(page.locator('.fc-property-view')).toBeVisible();
  await expect(page.locator('.fc-property-grid')).toContainText(
    'Internal name'
  );
  await expect(
    page.getByRole('button', { name: 'Toggle Model panel' })
  ).toHaveCount(0);
  await expect(page.locator('.content h1')).toHaveText('svelte-tiler');
  await expect(page.locator('.fc-report')).toContainText('svelte-tiler ready.');
  await expect(page.locator('.fc-statusbar')).toContainText('README.md');
  await expect(page.locator('.fc-tasks')).toContainText('custom-tiles.md');
});

test('opens docs files and live examples from the Model panel', async ({
  page,
}) => {
  await page.goto('/freecad');

  await page
    .locator('[role=treeitem]', { hasText: 'examples' })
    .first()
    .click();
  await page
    .locator('[role=treeitem]', { hasText: 'dnd.svelte' })
    .first()
    .click();

  await expect(page.locator('.example .board')).toBeVisible();
  await expect(page.locator('.example .column')).toHaveCount(2);
  await expect(page.locator('.example .column').first()).toHaveCSS(
    'color',
    'rgb(30, 31, 28)'
  );
  await expect(page.locator('.code-preview')).toBeVisible();
  await expect(page.locator('.code-preview pre')).toHaveCSS(
    'background-color',
    'rgb(29, 29, 29)'
  );
  await expect(page.locator('.fc-tab-title')).toContainText([
    'Model',
    'Property view',
    'README.md',
    'dnd.svelte',
    'Tasks',
    'Report view',
  ]);

  await expect(page.locator('.fc-report')).toContainText('Opened "dnd.svelte"');
});

test('floats a panel and docks it back', async ({ page }) => {
  await page.goto('/freecad');

  await page.getByRole('button', { name: 'Float Report view' }).click();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  await expect(floatingWindow).toBeVisible();
  await expect(page.locator('.fc-floating-layer')).toContainText('Report view');
  await expect(page.locator('.fc-report')).toBeVisible();

  await floatingWindow
    .getByRole('button', { name: 'Dock Report view' })
    .click();

  await expect(floatingWindow).toHaveCount(0);
  await expect(page.locator('.fc-report')).toBeVisible();
  await expect(page.locator('.fc-report')).toContainText(
    'Docked "Report view"'
  );
});

test('docks a floating panel by double-clicking its title bar', async ({
  page,
}) => {
  await page.goto('/freecad');

  await page.getByRole('button', { name: 'Float Report view' }).click();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  await expect(floatingWindow).toBeVisible();

  await floatingWindow
    .locator('.fc-float-titlebar')
    .dblclick({ position: { x: 80, y: 15 } });

  await expect(floatingWindow).toHaveCount(0);
  await expect(page.locator('.fc-report')).toBeVisible();
  await expect(page.locator('.fc-report')).toContainText(
    'Docked "Report view"'
  );
});

test('docks a floating panel by dragging its title bar to a tile edge', async ({
  page,
}) => {
  await page.goto('/freecad');

  await page.getByRole('button', { name: 'Float Report view' }).click();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  const initialBox = await floatingWindow.boundingBox();
  const tasksContent = page.locator('[data-tabs-content]', {
    has: page.locator('.fc-tasks'),
  });
  const tasksBox = await tasksContent.boundingBox();
  const titlebar = await floatingWindow
    .locator('.fc-float-titlebar')
    .boundingBox();
  if (!initialBox || !tasksBox || !titlebar) {
    throw new Error('Floating window or Tasks panel is not visible');
  }

  await page.mouse.move(
    titlebar.x + titlebar.width / 2,
    titlebar.y + titlebar.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    tasksBox.x + tasksBox.width - 2,
    tasksBox.y + tasksBox.height / 2,
    { steps: 20 }
  );

  await expect(tasksContent).toHaveAttribute('data-over', 'true');
  await expect(tasksContent).toHaveAttribute('data-hpart', 'end');
  await expect(tasksContent).toHaveAttribute('data-vpart', 'center');

  const highlightedBox = await floatingWindow.boundingBox();
  if (!highlightedBox)
    throw new Error('Floating window disappeared while moving');
  expect(highlightedBox.x).toBeGreaterThan(initialBox.x + 100);

  await page.mouse.up();

  await expect(floatingWindow).toHaveCount(0);
  await expect(page.locator('.fc-report')).toBeVisible();
  await expect(page.locator('.fc-report')).toContainText('svelte-tiler ready.');
  await expect(page.locator('.fc-report')).toContainText(
    'Split panel area horizontally'
  );
});

test('highlights a tab header and inserts a floating panel into a panel group', async ({
  page,
}) => {
  await page.goto('/freecad');

  await page.getByRole('button', { name: 'Float Report view' }).click();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  const tasksHeader = page
    .locator('[data-tabs-header]', { hasText: 'Tasks' })
    .first();
  const headerBox = await tasksHeader.boundingBox();
  const titlebar = await floatingWindow
    .locator('.fc-float-titlebar')
    .boundingBox();
  if (!headerBox || !titlebar) {
    throw new Error('Floating window or Tasks tab is not visible');
  }

  await page.mouse.move(
    titlebar.x + titlebar.width / 2,
    titlebar.y + titlebar.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    headerBox.x + headerBox.width - 4,
    headerBox.y + headerBox.height / 2,
    { steps: 20 }
  );

  await expect(tasksHeader).toHaveAttribute('data-over', 'true');
  await expect(tasksHeader).toHaveAttribute('data-hpart', 'end');
  await expect
    .poll(() =>
      tasksHeader.evaluate((el) => {
        const indicator = getComputedStyle(el, '::after');
        return {
          width: indicator.width,
          background: getComputedStyle(el).backgroundColor,
        };
      })
    )
    .toMatchObject({ width: '2px' });

  await page.mouse.up();

  await expect(floatingWindow).toHaveCount(0);
  const panelGroup = page.locator('[data-stabs]', {
    has: page.locator('[data-tabs-header]', { hasText: 'Tasks' }),
  });
  await expect(panelGroup.locator('[data-tabs-header]')).toHaveCount(2);
  await expect(panelGroup.locator('.fc-tab-title')).toContainText([
    'Tasks',
    'Report view',
  ]);
  await expect(page.locator('.fc-report')).toBeVisible();
});

test('rejects inserting a floating panel into a document tab group', async ({
  page,
}) => {
  await page.goto('/freecad');

  await page.getByRole('button', { name: 'Float Report view' }).click();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  const documentTabs = page
    .locator('[data-stabs]:has(> [data-tabs-bar] .fc-doc-tab)')
    .first();
  const readmeHeader = documentTabs
    .locator('[data-tabs-header]', { hasText: 'README.md' })
    .first();
  const headerBox = await readmeHeader.boundingBox();
  const titlebar = await floatingWindow
    .locator('.fc-float-titlebar')
    .boundingBox();
  if (!headerBox || !titlebar) {
    throw new Error('Floating window or document tab is not visible');
  }

  await page.mouse.move(
    titlebar.x + titlebar.width / 2,
    titlebar.y + titlebar.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    headerBox.x + headerBox.width - 4,
    headerBox.y + headerBox.height / 2,
    { steps: 20 }
  );

  await expect(readmeHeader).toHaveAttribute('data-over', 'false');

  await page.mouse.up();

  await expect(floatingWindow).toBeVisible();
  await expect(floatingWindow.locator('.fc-report')).toBeVisible();
  await expect(documentTabs.locator('[data-tabs-header]')).toHaveCount(1);
  await expect(documentTabs.locator('.fc-tab-title')).toHaveText(['README.md']);
});

test('rejects tabbing a document into a panel group at the tile center', async ({
  page,
}) => {
  await page.goto('/freecad');

  const sourceNode = page
    .locator('.fc-model-tree [role=treeitem]', { hasText: 'CHANGELOG.md' })
    .first();
  const source = await sourceNode.boundingBox();
  const tasksContent = page.locator('[data-tabs-content]', {
    has: page.locator('.fc-tasks'),
  });
  const tasksBox = await tasksContent.boundingBox();
  if (!source || !tasksBox) {
    throw new Error('Document node or Tasks content is not visible');
  }

  await page.mouse.move(
    source.x + source.width / 2,
    source.y + source.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    tasksBox.x + tasksBox.width / 2,
    tasksBox.y + tasksBox.height / 2,
    { steps: 20 }
  );

  await expect(tasksContent).toHaveAttribute('data-over', 'false');

  await page.mouse.up();

  const panelGroup = page.locator('[data-stabs]', {
    has: page.locator('[data-tabs-header]', { hasText: 'Tasks' }),
  });
  await expect(panelGroup.locator('[data-tabs-header]')).toHaveCount(1);
  await expect(panelGroup.locator('.fc-tab-title')).toHaveText(['Tasks']);
  await expect(page.locator('.fc-tasks')).toBeVisible();
});

test('keeps a floating panel floating when its title bar is dropped on a tile center', async ({
  page,
}) => {
  await page.goto('/freecad');

  await page.getByRole('button', { name: 'Float Report view' }).click();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  const content = page.locator('[data-tabs-content]', {
    has: page.locator('.content'),
  });
  const contentBox = await content.boundingBox();
  const titlebar = await floatingWindow
    .locator('.fc-float-titlebar')
    .boundingBox();
  if (!contentBox || !titlebar) {
    throw new Error('Floating window or document content is not visible');
  }

  await page.mouse.move(
    titlebar.x + titlebar.width / 2,
    titlebar.y + titlebar.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    contentBox.x + contentBox.width / 2,
    contentBox.y + contentBox.height / 2,
    { steps: 20 }
  );

  await expect(content).toHaveAttribute('data-over', 'false');
  await expect(floatingWindow).toBeVisible();

  await page.mouse.up();

  await expect(floatingWindow).toBeVisible();
  await expect(floatingWindow.locator('.fc-report')).toBeVisible();
  await expect(page.locator('.content h1')).toHaveText('svelte-tiler');
});

test('toggles dock panels from View → Panels', async ({ page }) => {
  await page.goto('/freecad');

  await page.getByRole('menuitem', { name: 'View' }).click();
  await page.getByRole('menuitem', { name: 'Panels' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Model' }).click();

  await expect(page.locator('.fc-model-tree')).toHaveCount(0);
  await expect(page.locator('.fc-property-view')).toBeVisible();

  await page.getByRole('menuitem', { name: 'View' }).click();
  await page.getByRole('menuitem', { name: 'Panels' }).click();
  await page.getByRole('menuitemcheckbox', { name: 'Model' }).click();

  await expect(page.locator('.fc-model-tree')).toBeVisible();
  await expect(page.locator('.fc-report')).toContainText('Hid panel "Model"');
  await expect(page.locator('.fc-report')).toContainText(
    'Showed panel "Model"'
  );
});

test('double-clicking a tab toggles floating', async ({ page }) => {
  await page.goto('/freecad');

  await page
    .locator('[data-tabs-header]', { hasText: 'Report view' })
    .dblclick();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  await expect(floatingWindow).toBeVisible();
  await expect(floatingWindow).toContainText('Report view');

  await floatingWindow
    .locator('[data-tabs-header]', { hasText: 'Report view' })
    .dblclick();

  await expect(floatingWindow).toHaveCount(0);
  await expect(page.locator('.fc-report')).toBeVisible();
});

test('drags a tab outside the layout to float, move, resize, and dock it', async ({
  page,
}) => {
  await page.goto('/freecad');

  const readmeHeader = page
    .locator('[data-tabs-header]', { hasText: 'README.md' })
    .first();
  const menubar = await page.locator('.fc-menubar').boundingBox();
  if (!menubar) throw new Error('Menubar is not visible');
  const source = await readmeHeader.boundingBox();
  if (!source) throw new Error('README tab header is not visible');

  const startX = source.x + source.width / 2;
  const startY = source.y + source.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 12, startY + 6, { steps: 3 });
  await page.mouse.move(menubar.x + 520, menubar.y + menubar.height / 2, {
    steps: 20,
  });
  await page.mouse.up();

  const floatingWindow = page.locator('[data-testid=fc-floating-window]');
  await expect(floatingWindow).toBeVisible();
  await expect(floatingWindow.locator('.content h1')).toHaveText(
    'svelte-tiler'
  );
  await expect(page.locator('.fc-report')).toContainText('Floated "README.md"');

  const initialBox = await floatingWindow.boundingBox();
  if (!initialBox) throw new Error('Floating window has no bounds');

  const titlebar = await floatingWindow
    .locator('.fc-float-titlebar')
    .boundingBox();
  const workspace = await page.locator('.fc-workspace').boundingBox();
  if (!titlebar || !workspace) {
    throw new Error('Floating titlebar or workspace is not visible');
  }
  await page.mouse.move(
    titlebar.x + titlebar.width / 2,
    titlebar.y + titlebar.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    titlebar.x + titlebar.width / 2 + 90,
    workspace.y + workspace.height * 0.35,
    { steps: 12 }
  );
  await page.mouse.up();
  const movedBox = await floatingWindow.boundingBox();
  if (!movedBox) throw new Error('Floating window was not moved');
  expect(movedBox.x).toBeGreaterThan(initialBox.x + 50);
  expect(movedBox.y).toBeGreaterThan(initialBox.y + 25);

  const resizeHandle = await floatingWindow
    .locator('.fc-float-resize')
    .boundingBox();
  if (!resizeHandle) throw new Error('Floating resize handle is not visible');
  await page.mouse.move(
    resizeHandle.x + resizeHandle.width / 2,
    resizeHandle.y + resizeHandle.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    resizeHandle.x + resizeHandle.width / 2 + 70,
    resizeHandle.y + resizeHandle.height / 2 + 60,
    { steps: 10 }
  );
  await page.mouse.up();
  const resizedBox = await floatingWindow.boundingBox();
  if (!resizedBox) throw new Error('Floating window was not resized');
  expect(resizedBox.width).toBeGreaterThan(movedBox.width + 50);
  expect(resizedBox.height).toBeGreaterThan(movedBox.height + 40);

  await floatingWindow.getByRole('button', { name: 'Dock README.md' }).click();

  await expect(floatingWindow).toHaveCount(0);
  await expect(page.locator('.content h1')).toHaveText('svelte-tiler');
  await expect(page.locator('.fc-report')).toContainText('Docked "README.md"');
});

test('splits a panel by dropping a tab on its edge', async ({ page }) => {
  await page.goto('/freecad');

  const readmeHeader = page
    .locator('[data-tabs-header]', { hasText: 'README.md' })
    .first();
  const source = await readmeHeader.boundingBox();
  const modelTree = await page.locator('.fc-model-tree').boundingBox();
  if (!source || !modelTree) throw new Error('Initial layout is not visible');

  const startX = source.x + source.width / 2;
  const startY = source.y + source.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 12, startY + 4, { steps: 3 });
  await page.mouse.move(
    modelTree.x + modelTree.width - 2,
    modelTree.y + modelTree.height / 2,
    { steps: 22 }
  );
  await page.mouse.up();

  await expect(page.locator('.fc-report')).toContainText(
    'Split panel area horizontally'
  );
  const modelBox = await page.locator('.fc-model-tree').boundingBox();
  const documentBox = await page.locator('.content').boundingBox();
  const reportBox = await page.locator('.fc-report').boundingBox();
  if (!modelBox || !documentBox || !reportBox) {
    throw new Error('Split columns are missing');
  }
  expect(documentBox.x).toBeGreaterThan(modelBox.x + modelBox.width - 5);
  expect(reportBox.x).toBeGreaterThan(documentBox.x + documentBox.width - 5);
});

test('rejects splitting a floating window by dropping onto its edge', async ({
  page,
}) => {
  await page.goto('/freecad');

  await page.getByRole('button', { name: 'Float Report view' }).click();
  await page.getByRole('button', { name: 'Float Tasks' }).click();
  await expect(page.locator('[data-testid=fc-floating-window]')).toHaveCount(2);

  for (const name of ['Model', 'Property view']) {
    await page.getByRole('menuitem', { name: 'View' }).click();
    await page.getByRole('menuitem', { name: 'Panels' }).click();
    await page.getByRole('menuitemcheckbox', { name }).click();
  }
  await page.getByRole('button', { name: 'Close README.md' }).click();

  const reportWindow = page
    .locator('[data-testid=fc-floating-window]')
    .filter({ has: page.locator('.fc-report') });
  const tasksWindow = page
    .locator('[data-testid=fc-floating-window]')
    .filter({ has: page.locator('.fc-tasks') });
  const reportContent = reportWindow.locator('[data-tabs-content]');
  const reportBox = await reportContent.boundingBox();
  const titlebar = await tasksWindow
    .locator('.fc-float-titlebar')
    .boundingBox();
  if (!reportBox || !titlebar) {
    throw new Error('Floating windows are not visible');
  }

  await page.mouse.move(
    titlebar.x + titlebar.width / 2,
    titlebar.y + titlebar.height / 2
  );
  await page.mouse.down();
  await page.mouse.move(
    titlebar.x + titlebar.width / 2 + 10,
    titlebar.y + titlebar.height / 2 + 5,
    { steps: 3 }
  );
  await page.mouse.move(reportBox.x + 20, reportBox.y + reportBox.height / 2, {
    steps: 25,
  });

  await expect(reportContent).toHaveAttribute('data-over', 'false');

  await page.mouse.up();

  await expect(page.locator('.fc-floating-layer [data-split]')).toHaveCount(0);
  await expect(reportWindow).toBeVisible();
  await expect(
    reportWindow.locator('.fc-float-body > [data-split]')
  ).toHaveCount(0);
  await expect(reportWindow.locator('[data-tabs-header]')).toHaveCount(1);
  await expect(reportWindow.locator('.fc-report')).toBeVisible();
});

test('shows the About dialog with the package version', async ({ page }) => {
  await page.goto('/freecad');

  await page.getByRole('menuitem', { name: 'Help' }).click();
  await page.getByRole('menuitem', { name: 'About svelte-tiler' }).click();

  const dialog = page.getByRole('dialog', { name: 'svelte-tiler' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Version 0.8.0');
  await expect(dialog).toContainText(
    'A small, unstyled library for building tiling user interfaces.'
  );
  await expect(dialog.getByRole('link')).toHaveCount(0);
  await dialog.getByRole('button', { name: 'Close' }).click();
  await expect(dialog).toHaveCount(0);
});

test('keeps menu item highlights inside the dropdown', async ({ page }) => {
  await page.goto('/freecad');

  await page.getByRole('menuitem', { name: 'File', exact: true }).click();
  const dropdown = page.locator('.fc-menu-dropdown');
  await expect(dropdown).toBeVisible();

  const bounds = await dropdown.evaluate((menu) => {
    const menuBox = menu.getBoundingClientRect();
    return [...menu.querySelectorAll('.fc-menu-item')].map((item) => {
      const box = item.getBoundingClientRect();
      return {
        inside:
          box.left >= menuBox.left &&
          box.right <= menuBox.right &&
          box.bottom <= menuBox.bottom,
      };
    });
  });
  expect(bounds.length).toBeGreaterThan(0);
  expect(bounds.every((item) => item.inside)).toBe(true);
});

test('switches to the VS Code theme from the top-right menu bar link', async ({
  page,
}) => {
  await page.goto('/freecad');

  const themeLink = page.getByRole('link', { name: 'VS Code' });
  await expect(themeLink).toBeVisible();

  const menubar = await page.locator('.fc-menubar').boundingBox();
  const linkBox = await themeLink.boundingBox();
  if (!menubar || !linkBox) throw new Error('Menu bar link is not visible');
  expect(linkBox.x + linkBox.width).toBeGreaterThan(
    menubar.x + menubar.width - 20
  );

  await themeLink.click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('.sidebar')).toBeVisible();
});

test('keeps GitHub in the top-right menu bar without duplicate links', async ({
  page,
}) => {
  await page.goto('/freecad');

  const githubLink = page.getByRole('link', { name: 'GitHub' });
  const themeLink = page.getByRole('link', { name: 'VS Code' });
  await expect(githubLink).toBeVisible();
  await expect(themeLink).toBeVisible();

  const menubar = await page.locator('.fc-menubar').boundingBox();
  const githubBox = await githubLink.boundingBox();
  const themeBox = await themeLink.boundingBox();
  if (!menubar || !githubBox || !themeBox) {
    throw new Error('Top-right menu bar links are not visible');
  }
  expect(githubBox.x).toBeGreaterThan(menubar.x + menubar.width / 2);
  expect(themeBox.x).toBeGreaterThan(githubBox.x + githubBox.width);
  expect(themeBox.x + themeBox.width).toBeGreaterThan(
    menubar.x + menubar.width - 20
  );

  await page.getByRole('menuitem', { name: 'Help' }).click();
  await expect(
    page.getByRole('menuitem', { name: 'GitHub repository' })
  ).toHaveCount(0);
});
