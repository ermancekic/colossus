import { button, controls, expect, leave, placeOnBack, pressed, setOut, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { scene } from '../support/scenes.ts';

test('the flight down from the clouds ends by itself', async ({ page }) => {
  await leave(page, 'Old Tam');
  await expect(page.getByRole('heading', { name: 'The Migration of Old Tam' })).toBeVisible();
  await expect(controls(page, 'Old Tam')).not.toBeInViewport();
  await expect(page.getByText('Any key to begin')).toBeHidden({ timeout: 15_000 });
  await expect(controls(page, 'Old Tam')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('The Meadowlands')).toBeVisible();

  // Only now somebody can read what to do first, and it stays until it has been done.
  const step = page.getByRole('status').filter({ has: page.getByLabel('First steps, 1 of 8') });
  await expect(step).toContainText('Something for tonight');
  await page.locator('.pointer').waitFor();
  await page.getByRole('navigation', { name: 'The way ahead' }).getByRole('button').last().click();
  await expect(step).toContainText('They are on their way.');
  await expect(step).toBeHidden();
  await button(page, 'Close').click();
  await expect(page.getByRole('region', { name: 'Berries' })).toBeHidden();

  // One after the other, or none of them any more. The settings bring them back.
  await expect(page.getByLabel('First steps, 2 of 8')).toBeVisible();
  await button(page, 'I know the way').click();
  await expect(page.getByLabel(/^First steps/)).toBeHidden();
  await button(page, /^Menu/).click();
  await button(page, 'Settings').click();
  await button(page, 'Show them again').click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  // Somebody is down there already, so the first one may be done as soon as it is told.
  await expect(page.getByLabel(/^First steps, [12] of 8/)).toBeVisible();
});

test('a click skips the flight and does nothing else', async ({ page }) => {
  await leave(page, 'Rumble');
  await expect(page.getByText('Any key to begin')).toBeVisible();
  // The beast is going to stand here, but this click must not select it.
  await page.mouse.click(800, 500);
  await expect(page.getByText('Any key to begin')).toBeHidden();
  await expect(controls(page, 'Rumble')).toBeInViewport({ ratio: 1 });
  await expect(page.getByText('On its mind')).toBeHidden();
});

test('set out, gather, build and change the pace', async ({ page }) => {
  await setOut(page, 'Bramble');

  const site = page.getByRole('navigation', { name: 'The way ahead' }).getByRole('button').first();
  await site.click();
  await expect(site).toHaveAttribute('aria-pressed', 'true');

  await button(page, /^Build$/).click();
  await button(page, /^Tent\./).click();
  await placeOnBack(page, 'Tent');

  await page.keyboard.press('w');
  await expect(pressed(page, /^Slow/)).toBeVisible();
  await button(page, /^Steady/).click();
  await expect(pressed(page, /^Steady/)).toBeVisible();

  // Space pauses, whatever has the focus, and presses nothing.
  await button(page, /^Rest/).focus();
  await page.keyboard.press('Space');
  await expect(pressed(page, /^Pause/)).toBeVisible();
  await expect(pressed(page, /^Steady/)).toBeVisible();
  await page.keyboard.press('3');
  await expect(pressed(page, /^3× speed/)).toBeVisible();
  await expect(page.getByText('Finished: Tent')).toBeVisible({ timeout: 30_000 });
});

test('the lower bar leaves the road to the picture', async ({ page }) => {
  await setOut(page, 'Bracken');
  // At most as much as `BAR` in ui/scale.ts tells the camera, at twice the size: so high it is in a fight.
  const hidden = await page
    .locator('.controls')
    .evaluate((bar) => Math.round(innerHeight - bar.getBoundingClientRect().top));
  expect(hidden).toBeLessThanOrEqual(108);
  expect(hidden).toBeGreaterThan(60);
});

test('build with the keyboard only', async ({ page }) => {
  await setOut(page, 'Heather');
  await page.keyboard.press('b');
  await button(page, /^Tent\./).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('It fits here.')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Tent' })).toBeHidden();
  await page.keyboard.press('3');
  await expect(page.getByText('Finished: Tent')).toBeVisible({ timeout: 30_000 });
});

test('change the choice of a branch', async ({ page }) => {
  const chosen = scene('fork', 0, (_events, hud) => {
    const { route, encounter, war } = hud();
    const [one, other] = route.fork?.options ?? [];
    const decided = typeof route.fork?.choice === 'number' && route.fork.ahead > 400 && one?.biome !== other?.biome;
    return decided && encounter === null && war.coming === null && war.here.length === 0;
  });
  await playFile(page, chosen);
  // The signpost on the belt has turned into the land it leads to.
  const signpost = button(page, /Chosen: /);
  await signpost.click();
  const ways = page.getByRole('region', { name: 'Which way?' });
  const other = ways.getByRole('button', { name: /Flat|Steep/, pressed: false }).first();
  const name = await other.getByRole('strong').textContent();
  await other.click();
  await expect(signpost).toHaveAccessibleName(new RegExp(`Chosen: ${name}`));
});
