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
  await button(page, 'New journey').click();
  await page.getByRole('textbox', { name: 'What is your beast called?' }).fill(beast);
  await page.getByRole('textbox', { name: 'Seed' }).fill('end to end');
  await button(page, 'Set out').click();
  // Any key ends the flight down from the clouds.
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: beast })).toBeVisible();
}

/** Moves the mouse along the back until the building fits there, and clicks. */
async function placeOnBack(page: Page): Promise<void> {
  const { width, height } = page.viewportSize()!;
  for (let x = 0.15; x < 0.7; x += 0.02) {
    await page.mouse.move(width * x, height * 0.46, { steps: 3 });
    const fits = page.getByText('It fits here.');
    if (!(await fits.isVisible())) continue;
    await page.mouse.click(width * x, height * 0.46);
    // The camera follows the mouse a little, so the spot may have moved away just then.
    if (!(await fits.isVisible())) return;
  }
  throw new Error('no free spot on the back');
}

test('set out, gather, build and change the pace', async ({ page }) => {
  await setOut(page, 'Bramble');

  const site = page.getByRole('navigation', { name: 'The way ahead' }).getByRole('button').first();
  await site.click();
  await expect(site).toHaveAttribute('aria-pressed', 'true');

  await button(page, 'Build').click();
  await button(page, /^Tent\./).click();
  await placeOnBack(page);
  await expect(page.getByRole('region', { name: 'Tent' })).toBeHidden();

  await page.keyboard.press('w');
  await expect(pressed(page, /^Slow/)).toBeVisible();
  await button(page, /^Steady/).click();
  await expect(pressed(page, /^Steady/)).toBeVisible();

  await page.keyboard.press('Space');
  await expect(pressed(page, /^Pause/)).toBeVisible();
  await page.keyboard.press('3');
  await expect(pressed(page, /^3× speed/)).toBeVisible();
  await expect(page.getByText('Finished: Tent')).toBeVisible({ timeout: 30_000 });
});

test('build with the keyboard only', async ({ page }) => {
  await setOut(page, 'Heather');
  await page.keyboard.press('b');
  await button(page, /^Tent\./).focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowRight');
  await expect(page.getByText('It fits here.')).toBeVisible();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Tent' })).toBeHidden();
  await page.keyboard.press('3');
  await expect(page.getByText('Finished: Tent')).toBeVisible({ timeout: 30_000 });
});

test('change the choice of a branch', async ({ page }) => {
  await playFile(page, fixture('full-town'));
  await button(page, /^Chosen: /).click();
  const ways = page.getByRole('region', { name: 'Which way?' });
  const other = ways.getByRole('button', { name: /flat|steep/, pressed: false }).first();
  const name = await other.getByRole('strong').textContent();
  await other.click();
  await expect(button(page, `Chosen: ${name}`)).toBeVisible();
});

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
