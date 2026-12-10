import { expect, test } from '@playwright/test';

test('shell loads with Mailpit status', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Inbox llega en S3' })).toBeVisible();
  await expect(page.getByText('Mailpit v1.34.1', { exact: true })).toBeVisible();
});

test('skip link is the first keyboard stop', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('#main-content')).toBeFocused();
});

test('theme toggle persists across reloads', async ({ page }) => {
  await page.goto('/');
  const html = page.locator('html');
  const before = await html.getAttribute('data-theme');
  await page.getByTestId('theme-toggle').click();
  const after = await html.getAttribute('data-theme');

  expect(after).not.toBe(before);
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', after ?? '');
});

test('desktop shell renders two full-height panels', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1024 });
  await page.goto('/');

  const layout = await page.evaluate(() => {
    const sidebar = document.querySelector<HTMLElement>('.sidebar');
    const main = document.querySelector<HTMLElement>('main.shell__main');
    const topbar = document.querySelector<HTMLElement>('.topbar');
    const content = document.querySelector<HTMLElement>('.shell__content');
    const menu = document.querySelector<HTMLElement>('.menu-button');
    const collapse = document.querySelector<HTMLElement>('.collapse-button');

    if (!sidebar || !main || !topbar || !content || !menu || !collapse) {
      throw new Error('Shell regions not found');
    }

    const sidebarBox = sidebar.getBoundingClientRect();
    const mainBox = main.getBoundingClientRect();
    const topbarBox = topbar.getBoundingClientRect();
    const contentBox = content.getBoundingClientRect();

    return {
      sidebar: {
        top: sidebarBox.top,
        height: sidebarBox.height,
        width: sidebarBox.width,
        right: sidebarBox.right,
      },
      main: { top: mainBox.top, height: mainBox.height, left: mainBox.left },
      topbar: { height: topbarBox.height, insideMain: main.contains(topbar) },
      contentWidth: contentBox.width,
      siblings: sidebar.parentElement === main.parentElement,
      topbars: document.querySelectorAll('.topbar').length,
      menuDisplay: getComputedStyle(menu).display,
      collapseDisplay: getComputedStyle(collapse).display,
    };
  });

  expect(layout.siblings).toBe(true);
  expect(layout.topbars).toBe(1);
  expect(layout.topbar.insideMain).toBe(true);
  expect(layout.topbar.height).toBe(56);
  expect(layout.menuDisplay).toBe('none');
  expect(layout.collapseDisplay).not.toBe('none');
  expect(layout.sidebar.top).toBe(layout.main.top);
  expect(layout.sidebar.height).toBe(layout.main.height);
  expect(layout.sidebar.width).toBe(240);
  expect(layout.main.left - layout.sidebar.right).toBe(16);
  expect(layout.contentWidth).toBeLessThanOrEqual(1180);
});

test('below 900px the sidebar becomes a full-height drawer', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');

  const menu = page.getByRole('button', { name: 'Abrir navegación' });
  await expect(menu).toBeVisible();
  await expect(page.getByRole('button', { name: 'Colapsar navegación' })).toBeHidden();

  await menu.click();
  await expect(page.locator('.sidebar')).toBeInViewport();

  const box = await page.locator('.sidebar').boundingBox();
  expect(box).not.toBeNull();
  expect(Math.round(box?.x ?? 0)).toBe(8);
  expect(Math.round(box?.y ?? 0)).toBe(8);
  expect(Math.round(box?.height ?? 0)).toBe(844 - 16);
});

test('320px viewport has no horizontal scroll', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  await page.goto('/');
  const sizes = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));

  expect(sizes.scrollWidth).toBeLessThanOrEqual(sizes.clientWidth + 1);
});

test('reduced motion disables transitions', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const duration = await page
    .getByTestId('theme-toggle')
    .evaluate((element) => getComputedStyle(element).transitionDuration);

  expect(['0s', '0ms']).toContain(duration);
});

test('planned sections are navigable', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('link', { name: /Templates/ }).click();
  await expect(page.getByRole('heading', { name: 'Templates llega en S4' })).toBeVisible();
});
