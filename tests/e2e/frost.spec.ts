import { button, expect, message, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { commanded, isPeaceful, scene, sceneAfter } from '../support/scenes.ts';

test('burn the road behind us when the Frost comes close', async ({ page }) => {
  // Whoever rests for too long meets it, and nobody else.
  const rich = scene('wood for a fire', 0, (events, hud) => {
    const { stores, beast, encounter } = hud();
    return isPeaceful(events, hud()) && encounter === null && stores.amounts[0] >= 60 && beast.satiety > 500;
  });
  const resting = commanded(rich, { do: 'set_pace', pace: 'rest' });
  const near = sceneAfter(resting, 'frost', 150, (events) => events.some(({ ev }) => ev === 'frost_near'));
  await playFile(page, near);
  // It is explained once, and before it is urgent.
  const hint = page.getByRole('status').filter({ hasText: 'Set the road behind us on fire (L).' });
  await expect(hint).toBeVisible();
  await hint.getByRole('button').click();
  await expect(hint).toBeHidden();
  // Some seconds pass until it is close enough for a warning.
  await expect(button(page, 'Burn the road')).toBeEnabled({ timeout: 30_000 });

  await page.keyboard.press('l');
  await expect(message(page, 'The Frost shies back from the fire')).toBeVisible();
  // It costs wood and takes a while until the next time.
  await page.keyboard.press('l');
  await expect(message(page, /Ready again in/)).toBeVisible();
});
