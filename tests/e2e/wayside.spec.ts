import type { ChoiceHud } from '../../web/src/generated/types.ts';
import { button, expect, hurryUntil, pressed, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { scene } from '../support/scenes.ts';

/** An answer that can be given, starts no fight and takes twelve seconds at most. The last one is only walking on. */
const peaceful = (choice: ChoiceHud) => choice.blocked === null && choice.foes.length === 0 && choice.stand <= 120;
const encounter = () =>
  scene(
    'wayside',
    50,
    (events, hud) =>
      events.some((event) => event.ev === 'encounter_opens') && hud().encounter!.choices.slice(0, -1).some(peaceful),
  );

test('answer an encounter with the mouse and read how it ended', async ({ page }) => {
  const save = encounter();
  await playFile(page, save);
  await page.keyboard.press('3');
  const card = page.getByRole('dialog');
  await expect(card).toBeVisible();
  await expect(pressed(page, /^1× speed/)).toBeVisible();
  const title = (await card.getAttribute('aria-label'))!;
  const question = await card.getByRole('paragraph').textContent();
  const answers = card.getByRole('listitem');
  await expect(answers).toHaveCount(save.hud.encounter!.choices.length);

  await answers.nth(save.hud.encounter!.choices.findIndex(peaceful)).getByRole('button').click();
  await expect(answers).toHaveCount(0);
  // The beast may have to stand for it.
  await hurryUntil(page, button(page, 'Go on'));
  await expect(card).toHaveAccessibleName(title);
  expect(await card.getByRole('paragraph').textContent()).not.toBe(question);
  await button(page, 'Go on').click();
  await expect(card).toBeHidden();
});

test('walk past an encounter with a key', async ({ page }) => {
  const save = encounter();
  await playFile(page, save);
  const card = page.getByRole('dialog');
  await expect(card).toBeVisible({ timeout: 10_000 });
  // Whoever was about to change the speed has not decided anything.
  const last = String(save.hud.encounter!.choices.length);
  await page.keyboard.press(last);
  await expect(card).toBeVisible();
  await page.waitForTimeout(1_000);
  await page.keyboard.press(last);
  await expect(card.getByRole('listitem')).toHaveCount(0);
});
