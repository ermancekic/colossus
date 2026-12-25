import { button, controls, expect, leave, test } from './player.ts';

test.describe('a system that asks for less motion', () => {
  test.use({ contextOptions: { reducedMotion: 'reduce' } });

  test('gets no flight and a picture that stands still, unless told otherwise', async ({ page }) => {
    const calm = page.locator('html.calm');
    await expect(calm).toHaveCount(1);
    await leave(page, 'Bracken');
    await expect(controls(page, 'Bracken')).toBeInViewport({ ratio: 1, timeout: 2_000 });
    await expect(page.getByText('Any key to begin')).toBeHidden();

    await page.keyboard.press('Escape');
    await button(page, 'Settings').click();
    await button(page, 'Full motion').click();
    await expect(calm).toHaveCount(0);
    await button(page, 'Same as system').click();
    await expect(calm).toHaveCount(1);
  });
});

test('less motion can be chosen, holds the camera still and is remembered', async ({ page }) => {
  await button(page, 'Settings').click();
  await button(page, 'Less motion').click();
  await page.keyboard.press('Escape');
  await page.reload();
  await expect(page.locator('html.calm')).toHaveCount(1);

  await leave(page, 'Shaggs');
  await expect(controls(page, 'Shaggs')).toBeInViewport({ ratio: 1, timeout: 2_000 });
  await page.keyboard.press('Space');
  // The flank of the beast. Clouds and fog go on drifting, also while the game is paused.
  const flank = { clip: { x: 600, y: 520, width: 300, height: 100 } };
  await page.mouse.move(800, 300);
  await page.waitForTimeout(500);
  const quiet = await page.screenshot(flank);
  // Without the setting the camera would follow the mouse to the edge.
  await page.mouse.move(1580, 300);
  await page.waitForTimeout(500);
  expect((await page.screenshot(flank)).equals(quiet)).toBe(true);
});
