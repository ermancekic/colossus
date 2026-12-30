import { playFile } from '../support/game.ts';
import { controls, expect, fixture, hurryUntil, message, setOut, test } from './player.ts';

/** As many letters as a name may have, and the widest of them. */
const LONGEST = 'W'.repeat(16);

test('not even the longest name moves anything on the card of the beast', async ({ page }) => {
  await setOut(page, LONGEST);
  const card = controls(page, LONGEST).getByRole('button').first();
  const right = await card.evaluate((element) => {
    const { paddingRight } = getComputedStyle(element);
    return element.getBoundingClientRect().right - parseFloat(paddingRight);
  });
  const bars = await card
    .locator('.vital .bar')
    .evaluateAll((all) => all.map((one) => [one.getBoundingClientRect().left, one.getBoundingClientRect().right]));
  expect(bars).toHaveLength(4);
  const name = (await card.locator('.beast-name').boundingBox())!;
  for (const [from, to] of bars) {
    expect(to).toBeLessThanOrEqual(right + 1);
    expect(from).toBeGreaterThan(name.x + name.width);
  }
});

test('the card of the beast has no words but its name, and says why it feels like that on asking', async ({ page }) => {
  // The widest of the names the game suggests.
  await setOut(page, 'Mossback');
  const card = controls(page, 'Mossback');
  expect((await card.getByRole('button').first().innerText()).trim()).toBe('Mossback');
  expect(await card.locator('.beast-name').evaluate((one) => one.scrollWidth - one.clientWidth)).toBeLessThanOrEqual(0);
  await card.locator('.vital').first().hover();
  await expect(page.getByRole('tooltip')).toHaveText(/^(Miserable|Grumpy|Calm|Content|Happy) \d+%/);
});

test('on the smallest laptop a red message has its picture and room for its words', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await playFile(page, fixture('shaking'));
  const told = message(page, /[Tt]hrown off|gone|damaged/).first();
  await hurryUntil(page, told);
  await expect(told.locator('.sprite')).toBeVisible();
  const { left, width } = await told.evaluate((line) => {
    const words = line.querySelector('span')!.getBoundingClientRect();
    return { left: words.left - line.getBoundingClientRect().left, width: words.width };
  });
  // Behind the picture, and wider than that.
  expect(left).toBeGreaterThan(30);
  expect(width).toBeGreaterThan(100);
});
