import { type Page } from '@playwright/test';
import type { Alert, Event, Hud } from '../../web/src/generated/types.ts';
import { button, expect, hurryUntil, message, pressed, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { isPeaceful, scene, visited } from '../support/scenes.ts';

const has = (events: readonly Event[], what: Event['ev']) => events.some(({ ev }) => ev === what);
/** Nothing else asks for an answer, so that every card stays where the test looks for it. */
const alone = ({ war, encounter, hounds, beast }: Hud) =>
  !war.arms && encounter === null && hounds.count === 0 && beast.demand === null;

const heard = (page: Page) => page.getByRole('meter', { name: 'What the city hears of us' });
const listeners = (page: Page) => page.getByRole('status', { name: 'They are here' });
/** The keys that hop on their buttons, because that is the thing to do now. */
const calling = (page: Page) => page.locator('.call').allTextContents();

/** What comes with the city itself. */
const OF_THE_CITY: ReadonlySet<Alert['code']> = new Set(['stirring', 'attack']);
/** Nor is anything else as bad, and there is no watchman, who would want the horn first. */
const untroubled = (hud: Hud) =>
  alone(hud) && hud.land?.ringer === null && hud.alerts.every(({ code, level }) => level < 3 || OF_THE_CITY.has(code));
/** Early enough that nobody has got up yet. */
const doors = () =>
  visited('ruins', 'stir', 'doors', 100, (events, hud) => has(events, 'hushed_wake') && untroubled(hud()));

test('wake the Fallen City and get away by standing still and holding on', async ({ page }) => {
  await playFile(page, doors());
  await expect(heard(page)).toHaveAttribute('aria-valuenow', /^\d+$/);
  // Whoever takes up a journey in the middle of a stretch is not told anew where that is.
  await expect(page.getByText('They were too loud.')).toBeHidden();
  await button(page, /^Build$/).click();
  await expect(button(page, 'To fight')).toBeVisible();
  await page.keyboard.press('3');
  await expect(listeners(page)).toContainText('Stand still (Q) and hold on (X).');
  // Nobody wants to see building cards now, and only what helps calls. A blow shows its price instead.
  await expect(button(page, 'To fight')).toBeHidden();
  expect(await calling(page)).toEqual(expect.arrayContaining(['Q', 'X']));
  await expect(page.locator('.blow .crew')).toHaveCount(0);
  await expect(page.locator('.blow .price').first()).toBeVisible();
  // Danger slows the time down, and nobody is called to arms.
  await expect(pressed(page, /^1× speed/)).toBeVisible();
  await page.keyboard.press('q');
  await expect(listeners(page)).toContainText('Now hold on (X).');
  await page.keyboard.press('x');
  await expect(listeners(page)).toContainText('Nobody breathes.');
  await expect(listeners(page)).toContainText(/They lose us in 0:\d\d/);
  await hurryUntil(page, page.getByRole('status').filter({ hasText: 'They sleep again' }));
  await expect(listeners(page)).toBeHidden();
  // The number is far below the limit again, and grows from there.
  await expect(heard(page)).toHaveAttribute('aria-valuenow', /^[0-3]?\d$/);
});

test('the fork tells what the Fallen City would hear of our town', async ({ page }) => {
  const fork = scene('fork to the city', 0, (events, hud) => {
    if (!has(events, 'fork_ahead')) return false;
    const { route } = hud();
    const loud = route.fork?.options.some((option) => (option.catch?.causes.length ?? 0) > 0);
    return !!loud && isPeaceful(events, hud()) && alone(hud());
  });
  await playFile(page, fork);
  // Whoever played before us may have chosen already. The token on the belt opens the card in any case.
  await button(page, /^Fork in/).click();
  const ways = page.getByRole('region', { name: 'Which way?' });
  await expect(ways.getByRole('button', { name: /Fallen City.*They listen/ })).toBeVisible();
  await expect(ways.getByRole('button', { name: /Fallen City.*(Stronger|Weaker) attacks/ })).toBeHidden();
});

test('on a small laptop the words below the belt do not touch each other', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  // Nobody is up yet, nor walks in his sleep where our steps could wake him.
  const asleep = ({ land }: Hud) => land?.awake === false && land.walker === null;
  const loud = visited(
    'ruins',
    'stir',
    'nearly awake',
    50,
    (events, hud) => has(events, 'land_warns') && untroubled(hud()) && asleep(hud()),
  );
  await playFile(page, loud);
  await expect(heard(page)).toBeVisible();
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
  // The worry comes with what helps, and with its key, where there is room for more than the worst.
  await page.setViewportSize({ width: 1920, height: 1080 });
  await hurryUntil(page, page.getByText('Something turns over in its sleep'));
  await expect(page.getByText(/^Stand still \(Q\)\. Hold on \(X\)/)).toBeVisible();
});

test('on a small laptop the line about them says what the sky has no room for', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await playFile(page, doors());
  await hurryUntil(page, listeners(page));
  await expect(listeners(page)).toContainText('Doors open along the street.');
  // The roofs begin right below. Nothing is written on them.
  await expect(page.locator('.big-words')).toHaveCount(0);
});

test('a horn that the last watchman cannot hear yet says so', async ({ page }) => {
  const seen = scene('watchman', 0, (_events, hud) => {
    const { land, people, beast } = hud();
    const waits = land?.ringer?.state === 'idle' && land.ringer.ahead > 0 && !land.ringer.hears_horn;
    return waits && alone(hud()) && people.on_ground === 0 && beast.wish === null;
  });
  await playFile(page, seen);
  await page.keyboard.press('h');
  await expect(message(page, 'The watchman is still too far away to hear the horn.')).toBeVisible();
});
