import { changed, read } from '../support/states.ts';
import { playFile } from '../support/game.ts';
import { button, expect, message, test } from './player.ts';

/** The full town, in which the first three have the fever. */
function fevered(): { name: string; mimeType: string; buffer: Buffer } {
  const text = changed(read('full-town'), (state) => {
    state.people.forEach((person, i) => {
      const ill = { ailment: 'fever', severity: 400_000 - i * 50_000, known: true, from: null, source: 'camp' };
      // Nobody else can catch it, so that the numbers stay.
      Object.assign(person, i < 3 ? { ill: { ...ill, eased: 0, burnt: 0, folded: null } } : { immune: 99 });
    });
    Object.assign(state, { plague: { going: true, known: true, last: 0, camp: null, gone: [] } });
  });
  return { name: 'fever.colossus.json', mimeType: 'application/json', buffer: Buffer.from(text) };
}

test('one click on the worry leads to the house, and one more hangs the yellow rag there', async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 720 });
  await playFile(page, fevered());
  await page.keyboard.press('Space');
  await expect(page.locator('.stores-card .people')).toContainText('3');
  const worry = button(page, /^Fever: 3 sick/);
  await expect(page.getByText(/^Hang the yellow rag on /)).toBeVisible();
  await worry.click();
  const hang = button(page, 'Hang the yellow rag');
  await expect(hang).toBeInViewport({ ratio: 1 });
  await expect(page.getByRole('complementary')).toContainText(/of the sick move in/);
  await hang.click();
  await expect(button(page, 'Take down the rag')).toBeInViewport({ ratio: 1 });
  // They walk there, and somebody sits down before the door.
  await page.keyboard.press('Space');
  await expect(page.getByRole('complementary')).toContainText('sits before the door', { timeout: 60_000 });
  await expect(page.getByRole('complementary')).toContainText('Lying here');
});

test('the card of somebody ill says how it goes on, and the list of people who it is', async ({ page }) => {
  await playFile(page, fevered());
  await page.keyboard.press('Space');
  await page.keyboard.press('p');
  const list = page.getByRole('complementary');
  await expect(list.getByText(/^ill, \d+%,$/)).toHaveCount(3);
  await list.getByRole('button', { name: /ill, 40%/ }).click();
  await expect(list).toContainText('Fever');
  await expect(list).toContainText(/Has to lie down in \d:\d\d\./);
  await expect(message(page, /has it from/)).toBeHidden();
});
