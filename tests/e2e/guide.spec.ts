import type { Page } from '@playwright/test';
import { button, expect, pressed, setOut, test } from './player.ts';

const open = async (page: Page) => {
  await button(page, 'Field guide').click();
  await expect(dialog(page)).toBeVisible();
};
const dialog = (page: Page) => page.getByRole('dialog', { name: 'Field guide' });
/** The page that lies open, by its name. */
const opened = (page: Page, name: string) => dialog(page).getByRole('article', { name, exact: true });

test('the guide leads from the title to every thing, and from there to whatever belongs to it', async ({ page }) => {
  await open(page);
  await expect(opened(page, 'The goal')).toBeVisible();

  await button(page, 'Buildings').click();
  const list = dialog(page).getByRole('list', { name: 'Buildings' });
  await list.getByRole('button', { name: 'Storehouse' }).click();
  const store = opened(page, 'Storehouse');
  await expect(store).toContainText('16 wood');
  await expect(store).toContainText('every load is bigger');

  // One thing leads to the next, across the chapters, and back again.
  await store.getByRole('button', { name: 'Rope Lift' }).click();
  await opened(page, 'Rope Lift').getByRole('button', { name: 'Gatherer' }).click();
  await expect(opened(page, 'Gatherer')).toBeVisible();
  await expect(pressed(page, 'People')).toBeVisible();
  await button(page, 'Back').click();
  await button(page, 'Back').click();
  await expect(store).toBeVisible();
  await expect(button(page, 'Back')).toHaveCount(0);

  // It opens again where it was closed.
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await open(page);
  await expect(store).toBeVisible();
});

test('the arrow keys turn the pages, from one chapter into the next', async ({ page }) => {
  await open(page);
  await page.keyboard.press('ArrowRight');
  await expect(opened(page, 'Time and view')).toBeVisible();
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await expect(opened(page, 'Burning the road')).toBeVisible();
  await expect(pressed(page, 'Sky')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(opened(page, 'The goal')).toBeVisible();
});

test('on the smallest laptop nothing sticks out, and the last line can be reached', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await open(page);
  await button(page, 'Lands').click();
  const land = opened(page, 'Meadowlands');
  await expect(land).toBeVisible();
  const { width, height } = page.viewportSize()!;
  const book = (await dialog(page).boundingBox())!;
  expect(book.x).toBeGreaterThanOrEqual(0);
  expect(book.y).toBeGreaterThanOrEqual(0);
  expect(book.x + book.width).toBeLessThanOrEqual(width);
  expect(book.y + book.height).toBeLessThanOrEqual(height);
  expect(await land.evaluate((one) => one.scrollWidth - one.clientWidth)).toBe(0);
  const tip = land.getByText('A good place to build up the town');
  await expect(tip).not.toBeInViewport({ ratio: 1 });
  await land.hover();
  await page.mouse.wheel(0, 600);
  await expect(tip).toBeInViewport({ ratio: 1 });
});

test('during a journey the guide opens at what is being built or chosen', async ({ page }) => {
  await setOut(page, 'Bramble');
  await page.keyboard.press('b');
  await button(page, /^Tent/).click();
  await page.keyboard.press('F1');
  await expect(opened(page, 'Tent')).toContainText('2 beds');
  await dialog(page).getByRole('button', { name: 'Lookout' }).click();

  // Esc closes the book alone. What was being built still waits for its place.
  await page.keyboard.press('Escape');
  await expect(dialog(page)).toHaveCount(0);
  await expect(page.getByRole('region', { name: 'Tent' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Tent' })).toHaveCount(0);

  // Every card knows its page.
  await button(page, 'Look at Bramble').click();
  await button(page, 'Look it up (F1)').click();
  await expect(opened(page, 'Mood')).toBeVisible();
  await button(page, 'Lands').click();
  await page.keyboard.press('Escape');

  // From the menu it opens where it was closed.
  await button(page, 'Menu (Esc)').click();
  await button(page, 'Field guide').click();
  await expect(opened(page, 'Meadowlands')).toBeVisible();
});
