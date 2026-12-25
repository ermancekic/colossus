import { fileURLToPath } from 'node:url';
import { button, expect, fixture, setOut, test } from './player.ts';
import { addFile, playFile } from '../support/game.ts';

test('save, come back after a reload and load', async ({ page }) => {
  await setOut(page, 'Thistle');
  await page.keyboard.press('3');
  await expect(page.getByText(/0:0[5-9] on the way/)).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  await page.getByRole('textbox', { name: 'Name for the new save' }).fill('At the start');
  await button(page, 'Save as new').click();
  await expect(page.getByText('Saved: At the start')).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Keep playing').click();
  await expect(page.getByText(/0:[12]\d on the way/)).toBeVisible();

  await page.reload();
  await button(page, 'Continue').click();
  await expect(page.getByRole('region', { name: 'Thistle' })).toBeVisible();
  await expect(page.getByText(/0:[12]\d on the way/)).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Save / Load').click();
  const named = page.getByRole('listitem').filter({ hasText: 'At the start' });
  await named.getByRole('button', { name: 'Load' }).click();
  await expect(page.getByText(/0:0\d on the way/)).toBeVisible();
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

test('an automatic save that fails is told, and so is that it works again', async ({ page }) => {
  await setOut(page, 'Mossback');
  const warning = page.getByText('The browser has no room left. Delete an old save.');
  // Leaving the page is one of the moments at which the game saves.
  const save = (room: boolean) =>
    page.evaluate((enough) => {
      const { put } = IDBObjectStore.prototype;
      if (!enough) {
        IDBObjectStore.prototype.put = () => {
          throw new DOMException('no room', 'QuotaExceededError');
        };
      }
      dispatchEvent(new Event('pagehide'));
      // The save has asked for its database by then, and writes in a moment.
      return new Promise<void>((resolve) =>
        setTimeout(() => {
          IDBObjectStore.prototype.put = put;
          resolve();
        }, 300),
      );
    }, room);

  // Only a journey that has gone on is saved again.
  await expect(page.getByText(/0:0[1-9] on the way/)).toBeVisible();
  await expect(warning).toBeHidden();
  await save(false);
  await expect(warning).toBeVisible();
  await page.waitForTimeout(500);
  await save(true);
  await expect(warning).toBeHidden();
});
