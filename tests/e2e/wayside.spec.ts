import type { Game } from '../../web/src/generated/colossus.js';
import type { ChoiceHud } from '../../web/src/generated/types.ts';
import { button, expect, hurryUntil, pressed, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { foresee, type Scene, scene } from '../support/scenes.ts';

/** The first answer that can be given, is not only walking on, and has an end that nobody disturbs. */
const peaceful = (choices: readonly ChoiceHud[], game: Game): number =>
  choices.slice(0, -1).findIndex(({ blocked, foes, stand }, choice) => {
    if (blocked || foes.length > 0 || stand > 120) return false;
    const { events, hud } = foresee(game, { do: 'decide', choice }, 500);
    const { coming, here, arms } = hud.war;
    const danger = events.some(({ ev }) => ev === 'raid_coming' || ev === 'hounds_coming' || ev === 'demands_life');
    return events.some(({ ev }) => ev === 'encounter_ends') && !danger && !coming && !arms && here.length === 0;
  });

function encounter(): { save: Scene; answer: number } {
  let answer = -1;
  const save = scene('wayside', 50, (events, hud, game) => {
    const opens = events.some(({ ev }) => ev === 'encounter_opens');
    answer = opens ? peaceful(hud().encounter!.choices, game) : -1;
    return answer >= 0;
  });
  return { save, answer };
}

test('answer an encounter with the mouse and read how it ended', async ({ page }) => {
  const { save, answer } = encounter();
  await playFile(page, save);
  await page.keyboard.press('3');
  const card = page.getByRole('dialog');
  await expect(card).toBeVisible();
  await expect(pressed(page, /^1× speed/)).toBeVisible();
  const title = (await card.getAttribute('aria-label'))!;
  const question = await card.getByRole('paragraph').textContent();
  const answers = card.getByRole('listitem');
  await expect(answers).toHaveCount(save.hud.encounter!.choices.length);

  await answers.nth(answer).getByRole('button').click();
  await expect(answers).toHaveCount(0);
  // The beast may have to stand for it.
  await hurryUntil(page, button(page, 'Go on'));
  await expect(card).toHaveAccessibleName(title);
  expect(await card.getByRole('paragraph').textContent()).not.toBe(question);
  await button(page, 'Go on').click();
  await expect(card).toBeHidden();
});

test('walk past an encounter with a key', async ({ page }) => {
  const { save } = encounter();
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
