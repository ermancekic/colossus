import type { Game } from '../../web/src/generated/colossus.js';
import type { ChoiceHud } from '../../web/src/generated/types.ts';
import { button, expect, hurryUntil, pressed, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { foresee, isPeaceful, type Scene, scene } from '../support/scenes.ts';

/** So long nobody may disturb us: what came of it waits for the end of every fight. */
const QUIET = 900;

/** The first answer that can be given, is not only walking on, and has an end that nobody disturbs. */
const peaceful = (choices: readonly ChoiceHud[], game: Game): number =>
  choices.slice(0, -1).findIndex(({ blocked, foes, stand }, choice) => {
    if (blocked || foes.length > 0 || stand > 120) return false;
    const { events, hud } = foresee(game, { do: 'decide', choice }, QUIET);
    return isPeaceful(events, hud) && events.some(({ ev }) => ev === 'encounter_ends');
  });

function encounter(): { save: Scene; answer: number } {
  let answer = -1;
  const save = scene('wayside', 50, (events, hud, game) => {
    const opens = events.some(({ ev }) => ev === 'encounter_opens') && isPeaceful(events, hud());
    answer = opens ? peaceful(hud().encounter!.choices, game) : -1;
    return answer >= 0;
  });
  return { save, answer };
}

/** Five seconds pass until it opens, and big words may still be in the sky: the end of a fight, a new landscape. */
const AFTER_THE_WORDS = { timeout: 25_000 };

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
  // A click that was on its way to the picture is no answer.
  await page.waitForTimeout(600);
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
  await expect(card).toBeVisible(AFTER_THE_WORDS);
  // Whoever was about to change the speed has not decided anything.
  const last = String(save.hud.encounter!.choices.length);
  await page.keyboard.press(last);
  await expect(card).toBeVisible();
  await page.waitForTimeout(1_400);
  await page.keyboard.press(last);
  await expect(card.getByRole('listitem')).toHaveCount(0);
});

test('a dialog takes all keys, and an encounter behind it hears none', async ({ page }) => {
  await playFile(page, encounter().save);
  const card = page.getByRole('dialog', { name: /./ }).filter({ has: page.getByRole('listitem') });
  await expect(card).toBeVisible(AFTER_THE_WORDS);
  await page.waitForTimeout(1_400);
  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  const field = page.getByRole('textbox', { name: 'Name for the new save' });
  await field.fill('');
  await field.pressSequentially('day 1 of 2', { delay: 60 });
  await expect(field).toHaveValue('day 1 of 2');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await expect(card).toBeVisible();
});
