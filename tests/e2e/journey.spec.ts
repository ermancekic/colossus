import { fileURLToPath } from 'node:url';
import { expect, test as base, type Page } from '@playwright/test';
import { addFile, playFile } from '../support/game.ts';

const fixture = (name: string) => fileURLToPath(new URL(`../fixtures/${name}.colossus.json`, import.meta.url));

/** Every test starts on the title screen and fails if the console reports an error. */
const test = base.extend({
  page: async ({ page }, use) => {
    const errors: string[] = [];
    page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
    page.on('pageerror', (error) => errors.push(String(error)));
    await page.goto('/');
    await use(page);
    expect(errors).toEqual([]);
  },
});

const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name });
const pressed = (page: Page, name: string | RegExp) => page.getByRole('button', { name, pressed: true });

async function setOut(page: Page, beast: string): Promise<void> {
  await button(page, 'Neue Reise').click();
  await page.getByRole('textbox', { name: 'Wie heißt dein Tier?' }).fill(beast);
  await page.getByRole('textbox', { name: 'Startwert' }).fill('Ende zu Ende');
  await button(page, 'Losziehen').click();
  await expect(page.getByRole('region', { name: beast })).toBeVisible();
}

/** Moves the mouse along the back until the building fits there, and clicks. */
async function placeOnBack(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  for (let x = 0.15; x < 0.7; x += 0.02) {
    await page.mouse.move(width * x, height * 0.46, { steps: 3 });
    if (await page.getByText('Hier passt es.').isVisible()) return page.mouse.click(width * x, height * 0.46);
  }
  throw new Error('no free spot on the back');
}

test('set out, gather, build and change the pace', async ({ page }) => {
  await setOut(page, 'Borke');

  const site = page.getByRole('navigation', { name: 'Der Weg vor euch' }).getByRole('button').first();
  await site.click();
  await expect(site).toHaveAttribute('aria-pressed', 'true');

  await button(page, 'Bauen').click();
  await button(page, /^Zelt\./).click();
  await placeOnBack(page);
  await expect(page.getByRole('region', { name: 'Zelt' })).toBeHidden();

  await page.keyboard.press('w');
  await expect(pressed(page, /^Langsam/)).toBeVisible();
  await button(page, /^Normal/).click();
  await expect(pressed(page, /^Normal/)).toBeVisible();

  await page.keyboard.press('Space');
  await expect(pressed(page, /^Pause/)).toBeVisible();
  await page.keyboard.press('3');
  await expect(pressed(page, /^3-fache/)).toBeVisible();
  await expect(page.getByText('Fertig gebaut: Zelt')).toBeVisible({ timeout: 30_000 });
});

test('build with the keyboard only', async ({ page }) => {
  await setOut(page, 'Alma');
  await page.keyboard.press('b');
  await button(page, /^Zelt\./).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('Hier passt es.')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Zelt' })).toBeHidden();
  await page.keyboard.press('3');
  await expect(page.getByText('Fertig gebaut: Zelt')).toBeVisible({ timeout: 30_000 });
});

test('pick a branch', async ({ page }) => {
  await playFile(page, fixture('full-town'));
  await expect(page.getByText('Welcher Weg?')).toBeVisible();
  const ways = page.getByRole('region', { name: 'Welcher Weg?' });
  const other = ways.getByRole('button', { name: /^(Weideland|Felsenhöhen)/, pressed: false }).first();
  const biome = (await other.textContent())!.match(/^(Weideland|Felsenhöhen)/)![0];
  await other.click();
  await expect(button(page, `Gewählt: ${biome}`)).toBeVisible();
});

test('save, come back after a reload and load', async ({ page }) => {
  await setOut(page, 'Farn');
  await page.keyboard.press('3');
  await expect(page.getByText(/0:0[5-9] unterwegs/)).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Speichern / Laden').click();
  await page.getByRole('textbox', { name: 'Name für den neuen Spielstand' }).fill('Am Anfang');
  await button(page, 'Neu speichern').click();
  await expect(page.getByText('Gespeichert: Am Anfang')).toBeVisible();
  await page.keyboard.press('Escape');
  await button(page, 'Weiterspielen').click();
  await expect(page.getByText(/0:[12]\d unterwegs/)).toBeVisible();

  await page.reload();
  await button(page, 'Weiterreisen').click();
  await expect(page.getByRole('region', { name: 'Farn' })).toBeVisible();
  await expect(page.getByText(/0:[12]\d unterwegs/)).toBeVisible();

  await page.keyboard.press('Escape');
  await button(page, 'Speichern / Laden').click();
  const named = page.getByRole('listitem').filter({ hasText: 'Am Anfang' });
  await named.getByRole('button', { name: 'Laden' }).click();
  await expect(page.getByText(/0:0\d unterwegs/)).toBeVisible();
});

test('export, delete and import', async ({ page }, info) => {
  await playFile(page, fixture('full-town'));
  await page.keyboard.press('Escape');
  await button(page, 'Speichern / Laden').click();
  const entry = page.getByRole('listitem').filter({ hasText: 'full-town' });

  const download = page.waitForEvent('download');
  await entry.getByRole('button', { name: 'Als Datei sichern' }).click();
  const file = info.outputPath((await download).suggestedFilename());
  expect(file).toContain('full-town.colossus.json');
  await (await download).saveAs(file);

  await entry.getByRole('button', { name: 'Löschen' }).click();
  await entry.getByRole('button', { name: 'Wirklich löschen' }).click();
  await expect(entry).toHaveCount(0);

  await addFile(page, file);
  await expect(page.getByText('Übernommen: full-town')).toBeVisible();
  await expect(entry).toHaveCount(1);

  await addFile(page, fileURLToPath(new URL('../../package.json', import.meta.url)));
  await expect(page.getByText('Diese Datei ist kein Spielstand oder beschädigt.')).toBeVisible();
});
