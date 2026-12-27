import { type Page } from '@playwright/test';
import { button, expect, expectCaptionsApart, hurryUntil, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { asItIs, isPeaceful, scene } from '../support/scenes.ts';
import { changed, inTheDunes, MIDNIGHT, read } from '../support/states.ts';

const heat = (page: Page) => page.getByRole('meter', { name: 'How hot we are' });
const strip = (page: Page) => page.getByRole('status', { name: 'They are here' });
/** The keys that hop on their buttons, because that is the thing to do now. */
const calling = (page: Page) => page.locator('.call').allTextContents();

/** Nobody asks for anything, and everybody has come home. */
const dunes = (name: string, facts: Parameters<typeof inTheDunes>[1]) =>
  asItIs(
    changed(read('full-town'), (state) => {
      inTheDunes(state, facts);
      state.tales.wayside = null;
    }),
    name,
  );

test('rest beside the mounds, and walk out into the light when they get up', async ({ page }) => {
  await playFile(
    page,
    dunes('mounds', {
      heat: 300_000,
      ribs: [
        [90, 5],
        [900, 0],
      ],
    }),
  );
  await expect(heat(page)).toContainText(/\d+%/);
  // Who lies there is told in words as well as by the sign.
  await expect(page.getByRole('img', { name: /The ribs of a colossus: Shade. Five mounds in the sand/ })).toBeVisible();
  await expect(page.getByRole('img', { name: /The ribs of a colossus: Shade. Nobody/ })).toBeVisible();
  await page.keyboard.press('q');
  await hurryUntil(page, strip(page));
  await expect(strip(page)).toContainText('Walk on (E), out into the light.');
  await expect(strip(page)).toContainText(/Out of the shade in 0:\d\d/);
  expect(await calling(page)).toContain('E');
  // The light does it for nothing: no blow calls for it.
  await expect(page.locator('.blow.now')).toHaveCount(0);
  await page.keyboard.press('e');
  await expect(strip(page)).toContainText('Keep walking');
  await hurryUntil(page, page.getByText('They are gone'));
  await expect(strip(page)).toBeHidden();
});

test('a rest in the sun is no rest, and the number says how far it is to the next shade', async ({ page }) => {
  await playFile(page, dunes('sun', { heat: 200_000, ribs: [[800, 0]] }));
  await expect(page.getByText('The sun is on us')).toBeVisible();
  await expect(heat(page)).toContainText(/shade in 0:\d\d/);
  await page.keyboard.press('q');
  await expect(page.getByText('This is no place to rest')).toBeVisible();
  await page.keyboard.press('e');
  await expect(page.getByText('This is no place to rest')).toBeHidden();
  await hurryUntil(page, page.getByText('Nobody lies here. Rest (Q)'));
  await expect(heat(page)).toContainText(/sun in 0:\d\d/);
});

test('at night nobody is asked to lie down, and the time runs to the light', async ({ page }) => {
  await playFile(page, dunes('night', { time: MIDNIGHT, ribs: [[900, 6]] }));
  await expect(heat(page)).toContainText(/light in \d:\d\d/);
  await expect(page.getByText(/They walk until it is light: \d:\d\d/).first()).toBeVisible();
  await expect(page.getByText(/Last chance to sleep/)).toBeHidden();
});

test('the fork tells what the Dune Sea asks of our town and what it gives', async ({ page }) => {
  const fork = scene('fork to the dunes', 0, (events, hud) => {
    if (!events.some(({ ev }) => ev === 'fork_ahead')) return false;
    const now = hud();
    const hot = now.route.fork?.options.some((option) => option.catch?.gauge === 'heat');
    return !!hot && isPeaceful(events, now) && now.encounter === null;
  });
  await playFile(page, fork);
  await button(page, /^Fork in/).click();
  const ways = page.getByRole('region', { name: 'Which way?' });
  await expect(
    ways.getByRole('button', { name: /Dune Sea.*Frost \+0:\d\d.*(Too hot: \d stop|Hot, but)/ }),
  ).toBeVisible();
});

for (const [width, height] of [
  [1280, 720],
  [1366, 768],
] as const)
  test(`at ${width}x${height} nothing about the dunes lies on anything else`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await playFile(
      page,
      dunes('narrow', {
        heat: 300_000,
        ribs: [
          [90, 5],
          [900, 0],
        ],
      }),
    );
    await expectCaptionsApart(page);
    await page.keyboard.press('q');
    await hurryUntil(page, strip(page));
    await expect(strip(page)).toContainText('Walk on (E), out into the light.');
    await expectCaptionsApart(page);
    const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
    const [line, left, right] = [await box('.strip.hush'), await box('.beast-face'), await box('.stores-card')];
    expect(line.x).toBeGreaterThanOrEqual(left.x + left.width);
    expect(line.x + line.width).toBeLessThanOrEqual(right.x);
  });
