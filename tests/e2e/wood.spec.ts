import { type Page } from '@playwright/test';
import { button, expect, expectCaptionsApart, hurryUntil, message, pressed, sign, test, voice } from './player.ts';
import { playFile } from '../support/game.ts';
import { asItIs } from '../support/scenes.ts';
import { changed, inTheWood, read } from '../support/states.ts';

const bloom = (page: Page) => page.getByRole('meter', { name: 'Who is in bloom' });
/** The keys that hop on their buttons, because that is the thing to do now. */
const calling = (page: Page) => page.locator('.call').allTextContents();

/** Nobody asks for anything, and everybody has come home. */
const wood = (name: string, facts: Parameters<typeof inTheWood>[1]) =>
  asItIs(
    changed(read('full-town'), (state) => {
      inTheWood(state, facts);
      state.tales.wayside = null;
    }),
    name,
  );

test('at the edge we hold on and walk, and everybody comes out with us', async ({ page }) => {
  await playFile(page, wood('edge', { ahead: 480, blooms: 3 }));
  await expect(bloom(page)).toContainText(/^3\/\d+/);
  await expect(
    sign(page, /The wood will call three of us: 0:\d\d\. Then hold on \(X\), and do not stop\./),
  ).toBeVisible();
  await hurryUntil(page, voice(page).filter({ hasText: 'Three of us want to stay' }));
  await page.keyboard.press('1');
  expect(await calling(page)).toEqual(['X']);
  await page.keyboard.press('x');
  await expect(button(page, 'Let go')).toBeVisible();
  await expect(voice(page)).toContainText(/Good\. Do not stop\. Out of the wood in 0:\d\d/);
  expect(await calling(page)).toEqual([]);
  await hurryUntil(page, message(page, /It falls off/).first());
  await expect(message(page, /stays? (there|behind|in the wood)/)).toHaveCount(0);
});

test('the card of a house tells what grows on it, and sends somebody', async ({ page }) => {
  await playFile(page, wood('roof', { ahead: 2_000, blooms: 0, cap: 310 }));
  await sign(page, /A cap is about to burst/).click();
  await expect(page.getByText(/The cap on the roof trembles. It bursts in 0:\d\d/)).toBeVisible();
  await button(page, 'Let it grow').click();
  await expect(page.getByText(/Here it may grow/)).toBeVisible();
  await button(page, 'Cut it now').click();
  await expect(page.getByText(/sees to it/)).toBeVisible();
  await expect(button(page, 'Cut it now')).toHaveCount(0);
});

for (const [width, height] of [
  [1280, 720],
  [1366, 768],
] as const)
  test(`at ${width}x${height} nothing about the wood lies on anything else`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await playFile(page, wood('narrow', { ahead: 480, blooms: 5, cap: 310 }));
    await expectCaptionsApart(page);
    // While the time stands still, the row below has one word more in it.
    await page.keyboard.press('Space');
    await expect(pressed(page, 'Pause')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Build', exact: true })).toBeInViewport({ ratio: 1 });
    await hurryUntil(page, voice(page).filter({ hasText: /Hold on \(X\)/ }));
    await expectCaptionsApart(page);
  });
