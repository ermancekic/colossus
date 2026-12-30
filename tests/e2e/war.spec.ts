import { type Page } from '@playwright/test';
import type { Event, Hud } from '../../web/src/generated/types.ts';
import { button, expect, hurryUntil, message, placeOnBack, pressed, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { firstOf, isPeaceful, readyFor, scene, STURDY, visited } from '../support/scenes.ts';

const blow = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
/** A blow that has been struck has to be waited for. */
const struck = (page: Page, name: string) => page.getByRole('button', { name, exact: true, disabled: true });

/** By day we see them from behind or on the road ahead, at night only their torches. */
const warned = (page: Page) =>
  page.getByRole('alert').filter({ has: page.getByRole('meter', { name: /behind|ahead/i }) });

test('meet a raid with all four blows and call to arms', async ({ page }) => {
  const comes: Parameters<typeof scene>[2] = (events, hud) =>
    events.some((event) => event.ev === 'raid_coming' && event.foes.some((foe) => foe.kind === 'reaver')) &&
    hud().encounter === null &&
    hud().hounds.count === 0 &&
    hud().beast.stamina > STURDY &&
    // They have to last until the fourth blow.
    hud().beast.stage === 0 &&
    hud().people.count >= 8;
  // The few journeys of the trace may miss it.
  const finds = [
    () => scene('raid', 50, comes),
    () => visited('meadow', 'raid', 'raid', 50, comes),
    () => visited('highland', 'raid', 'raid', 50, comes),
  ];
  await playFile(
    page,
    firstOf(finds, (find) => find()),
  );
  // At triple speed until they are announced, then slowly by itself.
  await page.keyboard.press('3');
  await expect(warned(page)).toBeVisible();
  await expect(pressed(page, /^1× speed/)).toBeVisible();

  await button(page, 'To arms!').click();
  await expect(pressed(page, 'In arms')).toBeVisible();
  await page.keyboard.press('m');
  await expect(button(page, 'To arms!')).toBeVisible();

  await hurryUntil(page, page.getByRole('status', { name: 'They are here' }));
  await page.keyboard.press('m');
  await expect(pressed(page, 'In arms')).toBeVisible();

  await blow(page, 'Stomp').click();
  await expect(struck(page, 'Stomp')).toBeVisible();
  await page.keyboard.press('v');
  await expect(struck(page, 'Toss')).toBeVisible();
  await blow(page, 'Roar').click();
  await expect(struck(page, 'Roar')).toBeVisible();
  // Hold on first, and it costs little.
  await page.keyboard.press('x');
  await expect(button(page, 'Let go')).toBeVisible();
  await page.keyboard.press('g');
  await expect(struck(page, 'Shake off')).toBeVisible();
  await expect(message(page, /It has stopped shaking|Thrown off|damaged/)).toBeVisible();
});

test('a raid ends and is summed up', async ({ page }) => {
  const lastBlow: Parameters<typeof scene>[2] = (events, hud) => {
    const ends = events.some((event) => event.ev === 'raid_ends') && !hud().outcome;
    if (!ends || !isPeaceful([], hud()) || hud().beast.anger >= 500) return false;
    // Nothing more urgent may follow at once. In the Fallen City they are not gone, they only sleep again, and
    // some come along behind it: for twenty seconds, which is no further than this however we hurry.
    const { leg_length, leg_left } = hud().route;
    return hud().land === null && leg_length - leg_left > 650;
  };
  // The few journeys of the trace may miss it.
  const finds = [
    () => scene('last blow', 30, lastBlow),
    () => visited('meadow', 'raid', 'last blow', 30, lastBlow),
    () => visited('highland', 'raid', 'last blow', 30, lastBlow),
  ];
  await playFile(
    page,
    firstOf(finds, (find) => find()),
  );
  await expect(page.getByRole('status').filter({ hasText: 'They are gone' })).toBeVisible();
  await expect(blow(page, 'Stomp')).toBeHidden();
  await expect(page.getByRole('img', { name: /^Balance/ })).toBeVisible();
});

test('toss the Carrion Wyrm in the moment it rears back', async ({ page }) => {
  // Whoever misses the moment gets another one, if the Frost and the beast have the time for it.
  const comes = (events: readonly Event[], hud: () => Hud) =>
    events.some((event) => event.ev === 'raid_begins' && event.foes[0]!.kind === 'wyrm') &&
    hud().frost.lead > 1_200 &&
    hud().beast.health > STURDY;
  const finds = [() => scene('wyrm', 5, comes), () => visited('meadow', 'raid', 'wyrm', 5, comes)];
  await playFile(
    page,
    firstOf(finds, (find) => find()),
  );
  const strength = page.getByRole('meter', { name: 'Carrion Wyrm' });
  await expect(strength).toBeVisible();
  await expect(strength).toHaveAttribute('aria-valuenow', '100');
  // The moment is short, and on a slow machine a key from outside would come too late. So the page itself presses it.
  await page.evaluate(() =>
    new MutationObserver(() => {
      const calls = [...document.querySelectorAll('[role=alert]')].some((alert) => alert.textContent.includes('Toss!'));
      if (calls) window.dispatchEvent(new KeyboardEvent('keydown', { key: 'v' }));
    }).observe(document.body, { childList: true, subtree: true, characterData: true }),
  );
  await page.keyboard.press('3');
  // At any other moment the horns take five percent.
  const left = async () => Number((await strength.getAttribute('aria-valuenow')) ?? 100);
  await expect.poll(left, { timeout: 60_000 }).toBeLessThan(80);
});

test('build a Guardhouse and find guards in it', async ({ page }) => {
  await playFile(page, readyFor('guardhouse'));
  await button(page, /^Build$/).click();
  await button(page, 'To fight').click();
  await button(page, /^Guardhouse\./).click();
  await placeOnBack(page, 'Guardhouse');
  await page.keyboard.press('Escape');
  await hurryUntil(page, message(page, 'Finished: Guardhouse'));
  await message(page, 'Finished: Guardhouse').getByRole('button').click();
  const panel = page.getByRole('complementary');
  await expect(panel.getByText('They meet whoever climbs up.')).toBeVisible();
  await expect(panel.getByText(/^[1-3]\/3$/)).toBeVisible();
});

test('choose the way while attackers are on their way', async ({ page }) => {
  const both = scene('fork and raid', 0, (_events, hud) => {
    const { route, encounter, war } = hud();
    const soon = war.coming !== null && war.coming.ticks > 100 && encounter === null;
    return soon && route.fork !== null && route.fork.choice === null && route.fork.ahead > 400;
  });
  await playFile(page, both);
  await expect(warned(page)).toBeVisible();
  // The warning has the place, the fork waits below it with its time.
  const ways = page.getByRole('region', { name: 'Which way?' });
  await expect(ways).toBeHidden();
  await button(page, /^Fork \d+:\d\d$/).click();
  await ways
    .getByRole('button', { name: /Flat|Steep/ })
    .first()
    .click();
  await expect(ways).toBeHidden();
  await expect(button(page, /^Fork \d+:\d\d$/)).toBeHidden();
});
