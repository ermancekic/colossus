import type { Page } from '@playwright/test';
import { button, expect, leave, setOut, test as base } from './player.ts';

/** How loud it is right now, as a player would hear it: measured where everything goes to the loudspeakers. */
const loudness = (page: Page) => page.evaluate(() => (window as unknown as { loudness: () => number }).loudness());

const test = base.extend({
  page: async ({ page }, use) => {
    await page.addInitScript(() => {
      const connect = AudioNode.prototype.connect as (this: AudioNode, ...to: unknown[]) => AudioNode;
      let meter: AnalyserNode | null = null;
      AudioNode.prototype.connect = function (this: AudioNode, ...to: unknown[]) {
        if (to[0] instanceof AudioDestinationNode && !meter) {
          meter = this.context.createAnalyser();
          meter.fftSize = 32_768;
          connect.call(this, meter);
        }
        return connect.apply(this, to);
      } as typeof AudioNode.prototype.connect;
      Object.assign(window, {
        loudness: () => {
          if (!meter) return 0;
          const wave = new Float32Array(meter.fftSize);
          meter.getFloatTimeDomainData(wave);
          return Math.sqrt(wave.reduce((sum, x) => sum + x * x, 0) / wave.length);
        },
      });
    });
    await page.reload();
    await use(page);
  },
});

test('nothing sounds before the first click, then the music begins, and one key silences it', async ({ page }) => {
  await button(page, 'New journey').waitFor();
  expect(await loudness(page)).toBe(0);
  await button(page, 'Settings').click();
  await expect.poll(() => loudness(page), { timeout: 30_000 }).toBeGreaterThan(0.002);

  // Also above a dialog.
  await page.keyboard.press('n');
  await expect(button(page, /^Off$/)).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(() => loudness(page)).toBeLessThan(0.0002);
  await page.keyboard.press('n');
  await expect.poll(() => loudness(page), { timeout: 30_000 }).toBeGreaterThan(0.002);
});

test('the sliders are remembered, and whoever moves one switches the sound on', async ({ page }) => {
  await button(page, 'Settings').click();
  await button(page, /^Off$/).click();
  const music = page.getByRole('slider', { name: 'Music' });
  await music.focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(button(page, /^On$/)).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await button(page, 'Settings').click();
  await expect(music).toHaveValue('2');
  await expect(page.getByRole('slider', { name: 'World' })).toHaveValue('8');
  await expect(button(page, /^On$/)).toHaveAttribute('aria-pressed', 'true');
});

test('the beast can be heard walking, and a pause holds its breath', async ({ page }) => {
  await button(page, 'Settings').click();
  // Only the world.
  await page.getByRole('slider', { name: 'Music' }).focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Escape');
  await setOut(page, 'Bramble');
  await expect.poll(() => loudness(page), { timeout: 30_000 }).toBeGreaterThan(0.004);
  await page.keyboard.press('Space');
  await expect.poll(() => loudness(page), { timeout: 30_000 }).toBeLessThan(0.0025);
  await button(page, 'Sound off').click();
  await expect(button(page, 'Sound on')).toBeVisible();
  await expect.poll(() => loudness(page)).toBeLessThan(0.0002);
});

test('whoever wants no sound fetches none, and silence ends no flight', async ({ page }) => {
  await leave(page, 'Bramble');
  await expect(page.getByText('Any key to begin')).toBeVisible();
  await page.keyboard.press('n');
  await page.waitForTimeout(400);
  await expect(page.getByText('Any key to begin')).toBeVisible({ timeout: 1 });
  await expect.poll(() => loudness(page)).toBeLessThan(0.0002);

  await page.reload();
  const fetched: string[] = [];
  page.on('request', (request) => {
    if (request.url().endsWith('.mp3')) fetched.push(request.url());
  });
  await setOut(page, 'Bramble');
  await expect(button(page, 'Sound on')).toBeVisible();
  await page.keyboard.press('3');
  await page.waitForTimeout(4_000);
  expect(fetched).toEqual([]);
  // It begins as soon as somebody wants it.
  await page.keyboard.press('n');
  await expect.poll(() => fetched.some((url) => url.includes('/music/')), { timeout: 60_000 }).toBe(true);
});
