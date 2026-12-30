import { stocked } from '../support/scenes.ts';
import { playFile } from '../support/game.ts';
import type { Page } from '@playwright/test';
import { button, expect, message, test } from './player.ts';

/** Goods for one of everything that can be improved. */
const rich = () => stocked('full-town', [60, 20, 60, 14]);

const card = (page: Page) => page.getByRole('complementary');

/** Walks along the back until the card of such a building is open. */
async function find(page: Page, improve: RegExp): Promise<void> {
  await expect(async () => {
    await page.keyboard.press('ArrowRight');
    await expect(button(page, improve)).toBeVisible({ timeout: 100 });
  }).toPass();
}

test('a Tent becomes a Cabin with a name, and weighs what was promised', async ({ page }) => {
  await playFile(page, rich());
  await page.keyboard.press('Space');
  await find(page, /^Improve: Cabin/);
  const load = page.locator('.gauge.narrow .change');
  const lean = page.locator('.gauge:not(.narrow) .change');
  await expect(load).toHaveCount(0);

  await button(page, /^Improve/).hover();
  const tip = page.getByRole('tooltip');
  await expect(tip).toContainText('3 beds instead of 2');
  await expect(tip).toContainText(/Closed for about 0:\d\d\./);
  const promised = [await load.locator('strong').textContent(), await lean.locator('strong').textContent()];
  const gauge = (name: string) => page.locator('.balance').getByRole('img', { name });

  await button(page, /^Improve/).click();
  await expect(card(page)).toContainText('Will be a Cabin');
  await expect(button(page, /^Improve/)).toBeHidden();
  // The mouse still lies where the button was, but nothing is to be decided any more.
  await expect(load).toHaveCount(0);
  await expect(gauge(`Load: ${promised[0]}`)).toBeVisible();
  await expect(gauge(`Balance: ${promised[1]}`)).toBeVisible();

  await page.keyboard.press('3');
  const told = message(page, /’s Cabin stands/);
  await expect(told).toBeVisible({ timeout: 60_000 });
  const [name] = (await told.textContent())!.match(/\S+ Cabin/)!;
  await expect(card(page).locator('.detail-title strong')).toHaveText(name);
  await expect(card(page)).toContainText('3 beds');
});

test('on the smallest laptop every card shows what can be done with the building', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await playFile(page, rich());
  await page.keyboard.press('Space');
  for (const name of ['Cabin', 'Longhouse', 'Windlass', 'Braced Deck']) {
    await find(page, new RegExp(`^Improve: ${name}`));
    await expect(button(page, /^Improve/)).toBeInViewport({ ratio: 1 });
    // A deck that carries something has to stay.
    if (name !== 'Braced Deck') await expect(button(page, 'Take down')).toBeInViewport({ ratio: 1 });
    await button(page, /^Improve/).hover();
    const tip = page.getByRole('tooltip');
    await expect(tip).toContainText(name);
    // It says what that weighs, and the balance shows it below.
    const bottom = await tip.evaluate((sign) => sign.getBoundingClientRect().bottom);
    const gauge = await page.locator('.balance').evaluate((bar) => bar.getBoundingClientRect().top);
    expect(bottom).toBeLessThanOrEqual(gauge);
  }
});
