import { t } from '../../web/src/i18n/index.ts';
import { playFile } from '../support/game.ts';
import { controls, expect, fixture, hurryUntil, message, setOut, test } from './player.ts';

/** As many letters as a name may have, and the widest of them. */
const LONGEST = 'W'.repeat(16);

test('neither the longest name nor the longest reason moves anything on the card of the beast', async ({ page }) => {
  await setOut(page, LONGEST);
  const card = controls(page, LONGEST).getByRole('button').first();
  const right = await card.evaluate((element) => {
    const { paddingRight } = getComputedStyle(element);
    return element.getBoundingClientRect().right - parseFloat(paddingRight);
  });
  const edges = await card
    .locator('.beast-words > *, .value .bar')
    .evaluateAll((all) => all.map((one) => one.getBoundingClientRect().right));
  for (const edge of edges) expect(edge).toBeLessThanOrEqual(right + 1);

  const reasons = [
    ...Object.values(t.causes).flat(),
    ...Object.values(t.misses).filter((text) => text !== null),
    ...Object.values(t.grudges),
    ...Object.values(t.offences),
    t.beast.stillAngry,
  ];
  const cut = await card
    .locator('.cause')
    .first()
    .evaluate((line, texts) => {
      const text = line.lastChild!;
      return texts.filter((reason) => {
        text.textContent = ` ${reason}`;
        return line.scrollWidth > line.clientWidth;
      });
    }, reasons);
  expect(cut, 'these need fewer words').toEqual([]);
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
