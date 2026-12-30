import { fileURLToPath } from 'node:url';
import { button, expect, fixture, setOut, sign, test } from './player.ts';
import { addFile, load, playFile } from '../support/game.ts';

test('save, come back after a reload and load', async ({ page }) => {
  await setOut(page, 'Thistle');
  await page.keyboard.press('3');
  await expect(page.getByLabel(/0:0[5-9] on the way/)).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  await page.getByRole('textbox', { name: 'Name for the new save' }).fill('At the start');
  await button(page, 'Save as new').click();
  await expect(page.getByText('Saved: At the start')).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Keep playing').click();
  await expect(page.getByLabel(/0:[12]\d on the way/)).toBeVisible();

  await page.reload();
  await button(page, 'Continue').click();
  await expect(page.getByRole('region', { name: 'Thistle' })).toBeVisible();
  await expect(page.getByLabel(/0:[12]\d on the way/)).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  await load(page, 'At the start');
  await expect(page.getByLabel(/0:0\d on the way/)).toBeVisible();

  // What was reached before is still there, below it the start of the stretch.
  await page.keyboard.press('Escape');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(page.getByRole('listitem').filter({ hasText: /Stretch 1, 6 people, 0:[1-4]\d/ })).toBeVisible();
  await expect(page.getByRole('listitem').filter({ hasText: 'Start of stretch 1' }).first()).toBeVisible();
});

test('the row of the journey being played loads what it says, and everything stays in the list', async ({ page }) => {
  await setOut(page, 'Thistle');
  await expect(page.getByLabel(/0:0[2-9] on the way/)).toBeVisible();
  // One of the moments at which the game saves by itself.
  await page.evaluate(() => dispatchEvent(new Event('pagehide')));
  await page.keyboard.press('3');
  await expect(page.getByLabel(/0:[2-5]\d on the way/)).toBeVisible();

  const clocks = () => page.getByRole('listitem').filter({ hasText: /Stretch 1, 6 people/ });
  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  await expect(clocks()).toHaveText(/0:0\d/);
  await load(page, 'Stretch 1, 6 people');
  await expect(page.getByLabel(/0:0\d on the way/)).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  await expect(clocks()).toHaveCount(2);
  await expect(clocks().first()).toHaveText(/0:[2-5]\d/);
  await expect(clocks().last()).toHaveText(/0:0\d/);
});

test('export, delete and import', async ({ page }, info) => {
  await playFile(page, fixture('full-town'));
  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  const entry = page.getByRole('listitem').filter({ hasText: 'full-town' });

  const download = page.waitForEvent('download');
  await entry.getByRole('button', { name: 'Save as file' }).click();
  const file = info.outputPath((await download).suggestedFilename());
  expect(file).toContain('full-town.colossus.json');
  await (await download).saveAs(file);

  await entry.getByRole('button', { name: 'Delete' }).click();
  await entry.getByRole('button', { name: 'Really delete' }).click();
  await expect(entry).toHaveCount(0);

  await addFile(page, file);
  await expect(page.getByText('Added: full-town')).toBeVisible();
  await expect(entry).toHaveCount(1);

  await addFile(page, fileURLToPath(new URL('../../package.json', import.meta.url)));
  await expect(page.getByText('This file is not a save or is damaged.')).toBeVisible();
});

test('an automatic save that fails is told, during the journey and after it', async ({ page }) => {
  await page.evaluate(() => {
    const { put } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.put = function (...entry) {
      if (document.documentElement.dataset.full) throw new DOMException('no room', 'QuotaExceededError');
      return put.apply(this, entry);
    };
  });
  /** Hiding the page is one of the moments at which the game saves. */
  const hide = (full: string) =>
    page.evaluate((value) => {
      document.documentElement.dataset.full = value;
      dispatchEvent(new Event('pagehide'));
    }, full);
  const words = 'The browser has no room left. Delete an old save.';
  const warning = sign(page, words);

  await setOut(page, 'Mossback');
  // Only a journey that has gone on is saved again.
  await expect(page.getByLabel(/0:0[1-9] on the way/)).toBeVisible();
  await expect(warning).toBeHidden();
  await hide('full');
  await expect(warning).toBeVisible();
  await page.waitForTimeout(500);
  await hide('');
  await expect(warning).toBeHidden();

  await page.evaluate(() => (document.documentElement.dataset.full = 'full'));
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await button(page, 'Title screen').click();
  await expect(button(page, 'New journey')).toBeVisible();
  await expect(page.getByText(words)).toBeVisible();
});
