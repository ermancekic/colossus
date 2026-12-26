import { type Page } from '@playwright/test';
import type { Event } from '../../web/src/generated/types.ts';
import { expect, hurryUntil, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { asItIs, isPeaceful, scene, sceneAfter } from '../support/scenes.ts';
import { changed, read, underSky } from '../support/states.ts';

const turns = (events: readonly Event[], to: string) =>
  events.some((event) => event.ev === 'day_turns' && event.part === to);
/** The line in the column on the left. */
const worry = (page: Page, text: string | RegExp) => page.locator('.alerts .alert').filter({ hasText: text });
const said = (page: Page, text: RegExp) => page.locator('.big-words').filter({ hasText: text });
/** The key that hops on its button. */
const call = (page: Page, key: string) => page.locator('.call').filter({ hasText: key });

test('a storm comes down the belt, counts down to its gusts and calls for the key that helps', async ({ page }) => {
  const near = changed(read('full-town'), (state) => underSky(state, 900, 'storm', 150));
  await playFile(page, asItIs(near, 'storm'));
  await expect(page.getByRole('img', { name: /^Storm\. Here in 0:0\d/ })).toBeVisible();
  await expect(worry(page, /^Storm in 0:0\d$/)).toBeVisible();
  // It is explained once.
  await expect(page.getByRole('status').filter({ hasText: 'A storm comes down the road' })).toBeVisible();
  await expect(worry(page, /gust in 0:0[4-9]/)).toBeVisible();
  await expect(call(page, 'X')).toBeHidden();
  await expect(worry(page, /gust in 0:0[1-3]/)).toBeVisible();
  await expect(call(page, 'X')).toBeVisible();
  await page.keyboard.press('x');
  await expect(call(page, 'X')).toBeHidden();
  await expect(worry(page, 'Let go (X) between the gusts to work.')).toBeVisible();
});

test('the sign beside the time tells when the night falls, and then our lamps are counted', async ({ page }) => {
  const dusk = scene('nightfall', 40, (events, hud) => {
    const { encounter } = hud();
    return turns(events, 'night') && isPeaceful(events, hud()) && encounter === null;
  });
  await playFile(page, dusk);
  await page.locator('.time .caption').hover();
  await expect(page.getByRole('tooltip')).toHaveText(/^Evening\s*Night falls in 0:0\d\./);
  await expect(said(page, /^Night\. [A-Z][a-z]+ lamps?\.$/)).toBeVisible();
  await expect(page.getByRole('tooltip')).toHaveText(/^Night\s*Dawn in 1:\d\d\./);
});

test('on a small laptop the weather can be read beside the card of a fork', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  const wet = changed(read('full-town'), (state) => underSky(state, 900, 'rain', -600, 9_000));
  const fork = sceneAfter(wet, 'fork in the rain', 10, (events) => events.some(({ ev }) => ev === 'fork_ahead'));
  await playFile(page, fork);
  const card = page.getByRole('region', { name: 'Which way?' });
  await hurryUntil(page, card);
  const line = worry(page, /^Rain, \d:\d\d more$/);
  await expect(line).toBeVisible();
  const [above, below] = [(await line.boundingBox())!, (await card.boundingBox())!];
  expect(above.y + above.height).toBeLessThanOrEqual(below.y);
});
