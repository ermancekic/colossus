import type { Page } from '@playwright/test';
import { GPU_FLAGS } from '../support/chrome.ts';
import { button, controls, expect, leave, setOut, test } from './player.ts';

// A browser of its own: once its graphics process has crashed, Chrome keeps pages away from the card for two minutes.
test.use({ launchOptions: { args: [...GPU_FLAGS, '--disable-domain-blocking-for-3d-apis'] } });

const SKY = { x: 400, y: 260, width: 300, height: 100 };
const FLANK = { x: 600, y: 520, width: 300, height: 100 };

/** How light a part of the picture is, 0..255. */
async function light(page: Page, clip: typeof SKY): Promise<number> {
  const data = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (data) => {
    const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${data}`)).blob());
    const context = new OffscreenCanvas(1, 1).getContext('2d')!;
    context.imageSmoothingQuality = 'high';
    context.drawImage(picture, 0, 0, 1, 1);
    return Math.max(...context.getImageData(0, 0, 1, 1).data.slice(0, 3));
  }, data);
}

test('the picture is the same again after the graphics card has started anew', async ({ page, browser }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await leave(page, 'Bracken');
  await expect(controls(page, 'Bracken')).toBeInViewport({ ratio: 1 });
  // While the game is paused nothing changes, and what does not change is not painted anew by itself.
  await page.keyboard.press('Space');
  await page.waitForTimeout(500);
  const sky = await light(page, SKY);
  const flank = await page.screenshot({ clip: FLANK });

  await page.evaluate(() =>
    document.querySelector('canvas')!.addEventListener('webglcontextrestored', () => (document.title = 'back')),
  );
  await (await browser.newBrowserCDPSession()).send('Browser.crashGpuProcess');
  await expect(page).toHaveTitle('back');
  await expect(async () => {
    expect((await page.screenshot({ clip: FLANK })).equals(flank)).toBe(true);
    expect(await light(page, SKY)).toBeGreaterThan(0.95 * sky);
  }).toPass({ timeout: 15_000 });
});

test('the title looks as always if the card goes while the first picture is being painted', async ({
  page,
  context,
}) => {
  // Another page than the one that has to stay free of errors: PixiJS complains about every shader the card takes with it.
  const other = await context.newPage();
  await other.addInitScript(() => {
    const { prototype } = WebGL2RenderingContext;
    const { linkProgram } = prototype;
    let shaders = 0;
    prototype.linkProgram = function (program) {
      if (++shaders === 3) {
        const card = this.getExtension('WEBGL_lose_context')!;
        card.loseContext();
        setTimeout(() => card.restoreContext(), 300);
      }
      linkProgram.call(this, program);
    };
  });
  await other.goto('/');
  for (const one of [page, other]) {
    await one.emulateMedia({ reducedMotion: 'reduce' });
    await expect(one.getByRole('button', { name: 'New journey' })).toBeVisible();
  }
  for (const part of [SKY, FLANK]) {
    // Neither dark nor white, which is what a browser shows until the card is back.
    await expect
      .poll(async () => Math.abs((await light(other, part)) - (await light(page, part))), { timeout: 15_000 })
      .toBeLessThan(15);
  }
});

/** Takes the card away for good. */
const loseCard = (page: Page) =>
  page.evaluate(() =>
    document.querySelector('canvas')!.getContext('webgl2')!.getExtension('WEBGL_lose_context')!.loseContext(),
  );

test('if the card never comes back the journey is saved, and goes on after a reload', async ({ page }) => {
  await setOut(page, 'Bracken');
  await loseCard(page);
  // Until then nothing happens that nobody could see.
  const time = page.getByLabel(/\d+:\d\d on the way$/);
  const now = await time.getAttribute('aria-label');
  const broken = page.getByRole('dialog', { name: 'The picture broke' });
  await expect(broken.getByText('Reload the page, your journey is saved.')).toBeVisible();
  await expect(time).toHaveAttribute('aria-label', now!);
  await broken.getByRole('button', { name: 'Reload' }).click();
  await button(page, 'Continue with Bracken').click();
  await expect(controls(page, 'Bracken')).toBeInViewport({ ratio: 1 });
});

test('nobody is promised a save that could not be made', async ({ page }) => {
  await setOut(page, 'Bracken');
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = () => {
      throw new DOMException('no room', 'QuotaExceededError');
    };
  });
  await loseCard(page);
  const broken = page.getByRole('dialog', { name: 'The picture broke' });
  await expect(broken.getByText('The browser has no room left. Delete an old save.')).toBeVisible();
  await expect(broken.getByText('your journey is saved')).toBeHidden();
});
