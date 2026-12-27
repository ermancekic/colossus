import { type Page } from '@playwright/test';
import type { Event } from '../../web/src/generated/types.ts';
import { expect, hurryUntil, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { asItIs, firstOf, isPeaceful, sceneAfter, visited } from '../support/scenes.ts';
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
  await expect(worry(page, 'All hold on, nobody works. Let go (X) between the gusts.')).toBeVisible();
});

test('the sign beside the time tells when the night falls, and then our lamps are counted', async ({ page }) => {
  // Where no land has a night of its own, and nothing else is told in the sky.
  const dusk = visited('meadow', 'night', 'nightfall', 40, (events, hud) => {
    const { encounter, route } = hud();
    return turns(events, 'night') && isPeaceful(events, hud()) && encounter === null && route.leg_left > 600;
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

test('whoever stops at dusk hears a story by the fire', async ({ page }) => {
  const dusk = changed(read('full-town'), (state) => underSky(state, 2_110));
  await playFile(page, asItIs(dusk, 'dusk'));
  await expect(worry(page, 'Rest (Q) for a story by the fire')).toBeVisible();
  await page.keyboard.press('q');
  await expect(worry(page, /^They gather by the fire: 0:1\d$/)).toBeVisible();
  await hurryUntil(page, said(page, /^They (tell|sit)/));
  // Once a night.
  await expect(worry(page, /by the fire/)).toHaveCount(0);
});

test('in the dark an attack is only torches until they are close', async ({ page }) => {
  // It comes at its own place on the road. For one of these hours that is at night.
  const torches = firstOf([1_200, 1_000, 1_500], (time) => {
    const save = changed(read('full-town'), (state) => underSky(state, time));
    return sceneAfter(save, 'torches', 20, (events) =>
      events.some((event) => event.ev === 'raid_coming' && !event.known),
    );
  });
  await playFile(page, torches);
  const card = page.getByRole('alert');
  await hurryUntil(page, card.filter({ hasText: 'Torches' }));
  await expect(card).toContainText('Nobody can count them');
  await expect(card).toContainText('call to arms (M)');
  // They come into the light, and get their names.
  await hurryUntil(page, card.filter({ hasNotText: 'Torches' }));
});
