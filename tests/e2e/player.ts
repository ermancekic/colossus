/** What the browser tests share: a page that must stay free of errors, and the ways of a player. */
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page, test as base } from '@playwright/test';

export { expect } from '@playwright/test';

export const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}.colossus.json`, import.meta.url));

/** Every test starts on the title screen and fails if the console reports an error. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto('/');
    await use(page);
    expect(errors).toEqual([]);
  },
});

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
export const pressed = (page: Page, name: string | RegExp) => page.getByRole('button', { name, pressed: true });
/** What the town tells at the bottom left. */
export const message = (page: Page, text: string | RegExp) =>
  page.getByRole('list', { name: 'Messages' }).getByRole('listitem').filter({ hasText: text });

/** Fills in the form and leaves. The camera is still in the clouds afterwards. */
export async function leave(page: Page, beast: string): Promise<void> {
  await button(page, 'New journey').click();
  await page.getByRole('textbox', { name: 'What is your beast called?' }).fill(beast);
  await page.getByRole('textbox', { name: 'Seed' }).fill('end to end');
  await button(page, 'Set out').click();
}

/** Any key ends the flight down from the clouds. */
export async function setOut(page: Page, beast: string): Promise<void> {
  await leave(page, beast);
  await expect(page.getByText('Any key to begin')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(controls(page, beast)).toBeInViewport({ ratio: 1 });
}

/** The card of the beast. While the picture tells something by itself, it waits beyond the edge with all the others. */
export const controls = (page: Page, beast: string) => page.getByRole('region', { name: beast });

/** At triple speed, also when danger slows the time down on the way there. */
export const hurryUntil = (page: Page, sight: Locator): Promise<void> =>
  expect(async () => {
    await page.keyboard.press('3');
    await expect(sight).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 45_000 });

/** Moves the mouse along the back until the building fits there, and clicks. */
export async function placeOnBack(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  // Just above the grass first, then up on a deck. Both keep their distance from the lower edge.
  for (const y of [height - 455, height - 555]) {
    for (let x = 0.15 * width; x < 0.72 * width; x += 22) {
      await page.mouse.move(x, y, { steps: 2 });
      const fits = page.getByText('It fits here.');
      if (!(await fits.isVisible())) continue;
      await page.mouse.click(x, y);
      // The camera follows the mouse a little, so the spot may have moved away just then.
      if (!(await fits.isVisible())) return;
    }
  }
  throw new Error('no free spot on the back');
}
