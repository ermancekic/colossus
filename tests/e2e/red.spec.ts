import { button, expect, hurryUntil, message, placeOnBack, test } from './player.ts';
import { addFile, playFile } from '../support/game.ts';
import { readyFor, scene } from '../support/scenes.ts';

test('build the Blood Altar and do every deed', async ({ page }) => {
  await playFile(page, readyFor('altar'));
  await expect(button(page, 'Let blood')).toBeHidden();
  await button(page, 'Build').click();
  await button(page, /^Blood Altar\./).click();
  await placeOnBack(page);
  await page.keyboard.press('Escape');
  await hurryUntil(page, message(page, 'Finished: Blood Altar'));
  await page.keyboard.press('1');

  await button(page, 'Let blood').click();
  await expect(message(page, 'We filled every pot we have')).toBeVisible();
  await expect(page.getByRole('meter', { name: 'How red the beast is' })).toBeVisible();
  await button(page, 'Goad').click();
  await expect(message(page, 'screams and runs')).toBeVisible();

  await button(page, 'Offer a life').click();
  const question = page.getByRole('dialog', { name: 'A life for the beast' });
  const candidate = question.getByRole('list', { name: 'Choose somebody' }).getByRole('button').nth(1);
  const name = (await candidate.getByRole('strong').textContent())!;
  await candidate.click();
  await question.getByRole('button', { name: 'Warmth' }).click();
  await question.getByRole('button', { name: `Send for ${name}` }).click();
  const lastLook = page.getByRole('dialog', { name });
  await expect(lastLook.getByRole('button', { name: 'To the altar', disabled: true })).toBeVisible();
  await lastLook.getByRole('button', { name: `No. Stay, ${name}.` }).click();
  await expect(lastLook).toBeHidden();

  await question.getByRole('button', { name: `Send for ${name}` }).click();
  await lastLook.getByRole('button', { name: 'To the altar', disabled: false }).click();
  await expect(message(page, `${name} is walking to the altar.`)).toBeVisible();
  await hurryUntil(page, message(page, `${name} knelt at the altar and did not get up.`));
  await expect(message(page, 'The Frost draws back')).toBeVisible();

  await page.keyboard.press('p');
  const people = page.getByRole('complementary');
  await expect(people.getByRole('listitem').filter({ hasText: name })).toHaveText(/given at the altar/);
});

test('a red journey comes back from a save and from a file as red as it was', async ({ page }, info) => {
  const crimson = scene('crimson', 0, (_events, hud) => hud().beast.stage === 2 && hud().beast.red > 550);
  await playFile(page, crimson);
  await page.keyboard.press('Space');
  const red = page.getByRole('meter', { name: 'How red the beast is' });
  const stage = page.getByRole('region', { name: crimson.hud.beast.name }).getByText('Crimson');
  await expect(stage).toBeVisible();
  const shade = (await red.getAttribute('aria-valuetext'))!;

  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  await page.getByRole('textbox', { name: 'Name for the new save' }).fill('Blood on the road');
  await button(page, 'Save as new').click();
  const entry = page.getByRole('listitem').filter({ hasText: 'Blood on the road' });
  const download = page.waitForEvent('download');
  await entry.getByRole('button', { name: 'Save as file' }).click();
  const file = info.outputPath('Out of the file.colossus.json');
  await (await download).saveAs(file);

  await page.reload();
  await button(page, 'Saved journeys').click();
  await addFile(page, file);
  for (const name of ['Blood on the road', 'Out of the file']) {
    await page.getByRole('listitem').filter({ hasText: name }).getByRole('button', { name: 'Load' }).click();
    await page.keyboard.press('Space');
    await expect(stage).toBeVisible();
    await expect(red).toHaveAttribute('aria-valuetext', shade);
    await page.keyboard.press('Escape');
    await button(page, 'Save / Load').click();
  }
});
