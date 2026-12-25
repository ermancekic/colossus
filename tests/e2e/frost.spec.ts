import { button, expect, message, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { isPeaceful, scene } from '../support/scenes.ts';

test('burn the road behind us when the Frost comes close', async ({ page }) => {
  const near = scene(
    'frost',
    30,
    (events, hud) =>
      events.some(({ ev }) => ev === 'frost_near') &&
      isPeaceful(events, hud()) &&
      hud().encounter === null &&
      hud().deeds.burn.blocked === null,
  );
  await playFile(page, near);
  const deed = button(page, 'Burn the road');
  await expect(deed).toBeEnabled();
  // It is explained once.
  const hint = page.getByRole('status').filter({ hasText: 'Set the road behind us on fire (L).' });
  await expect(hint).toBeVisible();
  await hint.getByRole('button').click();
  await expect(hint).toBeHidden();

  await page.keyboard.press('l');
  await expect(message(page, 'The Frost shies back from the fire')).toBeVisible();
  // It costs wood and takes a while until the next time.
  await page.keyboard.press('l');
  await expect(message(page, /Ready again in/)).toBeVisible();
});
