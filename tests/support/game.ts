/** Steps through the interface that several scripts share, the way a player takes them. */
import { basename } from 'node:path';
import type { Page } from '@playwright/test';

/** From the title screen: adds the file to the saves and plays on from there. */
export async function playFile(page: Page, file: string): Promise<void> {
  await page.getByRole('button', { name: 'Saved journeys' }).click();
  await addFile(page, file);
  await page
    .getByRole('listitem')
    .filter({ hasText: basename(file, '.colossus.json') })
    .getByRole('button', { name: 'Load' })
    .first()
    .click();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
}

/** In the list of saves. */
export async function addFile(page: Page, file: string): Promise<void> {
  const chooser = page.waitForEvent('filechooser');
  await page.getByRole('button', { name: 'Open a file' }).click();
  await (await chooser).setFiles(file);
}
