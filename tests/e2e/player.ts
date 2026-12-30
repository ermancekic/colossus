/** What the browser tests share: a page that must stay free of errors, and the ways of a player. */
import { fileURLToPath } from 'node:url';
import { expect, type Locator, type Page, test as base } from '@playwright/test';
import { collectErrors } from '../support/chrome';

export { expect } from '@playwright/test';

export const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}.colossus.json`, import.meta.url));

/** Every test starts on the title screen and fails if the console reports an error. */
export const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    collectErrors(page, errors);
    await page.goto('/');
    await use(page);
    expect(errors).toEqual([]);
  },
});

export const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
export const pressed = (page: Page, name: string | RegExp) => page.getByRole('button', { name, pressed: true });
/** The small sign of something that wants something from us. Its words are its name. */
export const sign = (page: Page, words: string | RegExp) =>
  page.getByRole('list', { name: 'Worries' }).getByRole('button', { name: words });
/** The one line below the belt that speaks. */
export const voice = (page: Page) => page.locator('.voice');
/** What the town tells below the beast. */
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

/** What stands below the belt: each part whole, and none on the one before it. */
export async function expectCaptionsApart(page: Page): Promise<void> {
  const boxes = await page.locator('.belt-captions > *').evaluateAll((all) =>
    all.map((one) => {
      const { left, right } = one.getBoundingClientRect();
      // Both are rounded.
      return { left, right, whole: one.scrollWidth - one.clientWidth <= 1 };
    }),
  );
  expect(boxes).toHaveLength(3);
  for (const [i, { left, whole }] of boxes.entries()) {
    expect(whole).toBe(true);
    if (i > 0) expect(left).toBeGreaterThan(boxes[i - 1]!.right);
  }
}

/** The card of the beast. While the picture tells something by itself, it waits beyond the edge with all the others. */
export const controls = (page: Page, beast: string) => page.getByRole('region', { name: beast });

/** At triple speed, also when danger slows the time down on the way there. */
export const hurryUntil = (page: Page, sight: Locator): Promise<void> =>
  expect(async () => {
    await page.keyboard.press('3');
    await expect(sight).toBeVisible({ timeout: 1_000 });
  }).toPass({ timeout: 45_000 });

/** Moves the mouse along the back until the building fits there, and clicks until it stands. */
export async function placeOnBack(page: Page, building: string): Promise<void> {
  const { width, height } = page.viewportSize()!;
  const card = page.getByRole('region', { name: building });
  // Just above the grass first, then up on a deck. Both keep their distance from the lower edge.
  for (const y of [height - 475, height - 575]) {
    for (let x = 0.15 * width; x < 0.72 * width; x += 22) {
      await page.mouse.move(x, y, { steps: 2 });
      if (!(await card.getByText('It fits here.').isVisible())) continue;
      await page.mouse.click(x, y);
      // The card closes once it is done. The camera follows the mouse, so the spot may have moved away just then.
      const done = await card.waitFor({ state: 'hidden', timeout: 1_000 }).then(
        () => true,
        () => false,
      );
      if (done) return;
    }
  }
  throw new Error(`no place for: ${building}`);
}
