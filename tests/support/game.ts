/** Steps through the interface that several scripts share, the way a player takes them. */
import { basename } from 'node:path';
import type { Page } from '@playwright/test';

/** A path, or a file that exists only in memory. */
export type SaveFile = string | { name: string; mimeType: string; buffer: Buffer };

const nameOf = (file: SaveFile) => basename(typeof file === 'string' ? file : file.name, '.colossus.json');

/** From the title screen: adds the file to the saves and plays on from there. */
export async function playFile(page: Page, file: SaveFile): Promise<void> {
  await page.getByRole('button', { name: 'Saved journeys' }).click();
  await addFile(page, file);
  await page
    .getByRole('listitem')
    .filter({ hasText: nameOf(file) })
    .getByRole('button', { name: 'Load' })
    .first()
    .click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
}

/** In the list of saves. */
export async function addFile(page: Page, file: SaveFile): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a file' }).click();
  await (await chooser).setFiles(file);
}
