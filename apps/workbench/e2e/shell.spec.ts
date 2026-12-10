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
