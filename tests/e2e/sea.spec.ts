import { type Page } from '@playwright/test';
import { button, expect, expectCaptionsApart, hurryUntil, message, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { asItIs } from '../support/scenes.ts';
import { changed, inTheSea, read } from '../support/states.ts';

const draft = (page: Page) => page.getByRole('meter', { name: 'What the next deep lets pass' });
/** The keys that hop on their buttons, because that is the thing to do now. */
const calling = (page: Page) => page.locator('.call').allTextContents();

/** Nobody asks for anything, and everybody has come home. */
const sea = (name: string, facts: Parameters<typeof inTheSea>[1]) =>
  asItIs(
    changed(read('full-town'), (state) => {
      inTheSea(state, facts);
      state.tales.wayside = null;
    }),
    name,
  );

test('the warning before a deep opens the stores, and what goes overboard makes us lighter', async ({ page }) => {
  await playFile(page, sea('mark', { ahead: 900, holds: 500 }));
  await expect(draft(page)).toContainText(/Deep in \d:\d\d, holds \d+%/);
  const warning = page.getByText(/\d+% too heavy for the deep: \d:\d\d/);
  await expect(warning).toBeVisible();
  await expect(page.getByText(/It would cost .+ (Throw|or throw) something overboard \(I\)/)).toBeVisible();
  const heavy = Number((await warning.textContent())!.match(/\d+/)![0]);
  await warning.click();
  const throwAway = button(page, /^Throw \d+ food overboard$/);
  await throwAway.click();
  await throwAway.click();
  await expect.poll(async () => Number((await warning.textContent())!.match(/\d+/)![0])).toBeLessThan(heavy);
});

test('in a deep we hold on and walk, and are told what it keeps', async ({ page }) => {
  await playFile(page, sea('deep', { ahead: 260, holds: 300 }));
  await hurryUntil(page, page.getByText(/A wave comes over us: \d:\d\d/));
  await page.keyboard.press('1');
  expect(await calling(page)).toEqual(['X']);
  await page.keyboard.press('x');
  await expect(button(page, 'Let go')).toBeVisible();
  await expect(page.getByText(/^Good\. /)).toBeVisible();
  expect(await calling(page)).toEqual([]);
  await hurryUntil(page, message(page, /The wave takes .+ The beast swallows water\./).first());
  await hurryUntil(page, message(page, /We are out of the deep\. It keeps /).first());
  await expect(message(page, /can swim for/)).toHaveCount(0);
});

for (const [width, height] of [
  [1280, 720],
  [1366, 768],
] as const)
  test(`at ${width}x${height} nothing about the sea lies on anything else`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await playFile(page, sea('narrow', { ahead: 300, holds: 300 }));
    await expectCaptionsApart(page);
    await hurryUntil(page, page.getByText(/A wave comes over us|Too heavy for the deep/).first());
    await expectCaptionsApart(page);
  });
