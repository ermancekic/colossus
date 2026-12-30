import { type Page } from '@playwright/test';
import type { Event, Hud, OutcomeKind } from '../../web/src/generated/types.ts';
import { button, controls, expect, test } from './player.ts';
import { playFile } from '../support/game.ts';
import { beginning, firstOf, scene, sceneAfter } from '../support/scenes.ts';

const ends = (end: OutcomeKind) => (events: readonly Event[]) =>
  events.some((event) => event.ev === 'ended' && event.kind === end);

/** Everybody who has ever been with us stands in the book, and what became of them. */
async function readBook(page: Page, hud: Hud): Promise<void> {
  const book = page.getByRole('region', { name: 'The Book of Names' });
  const { book: names, tales, carried } = hud.outcome!.record;
  await expect(book.getByRole('listitem')).toHaveCount(names.length);
  for (const { name } of names) await expect(book.getByText(name, { exact: true })).toBeVisible();
  await expect(book.getByRole('paragraph')).toHaveCount(tales.length + (carried > 0 ? 1 : 0));
}

test('arrive, read the Book of Names and travel on', async ({ page }) => {
  const arrival = scene('arrived', 10, ends('arrived'));
  const { name } = arrival.hud.beast;
  await playFile(page, arrival);
  await expect(page.getByRole('heading', { name: 'The Sunvale' })).toBeVisible();
  await expect(controls(page, name)).not.toBeInViewport();
  const end = page.getByRole('dialog', { name: 'The Sunvale' });
  // The first moment belongs to the valley. After that the keys of the game still do nothing, but Enter goes on.
  await page.keyboard.press('Enter');
  await page.waitForTimeout(2_600);
  await page.keyboard.press('c');
  await expect(end).toBeHidden();
  await page.keyboard.press('Enter');
  await expect(end.getByText(/^[\d,]+ points$/)).toBeVisible();
  await expect(end.getByRole('img', { name: /^[1-3] of 3 leaves$/ })).toBeVisible();
  await readBook(page, arrival.hud);

  await end.getByRole('button', { name: 'Travel on' }).click();
  await expect(end).toBeHidden();
  await expect(page.getByText('Something white stands at the gate.')).toBeVisible();
  await expect(controls(page, name)).toBeInViewport({ ratio: 1 });
  await expect(page.getByLabel(/^Stretch \d+ of 16$/)).toBeVisible();
  const time = page.getByLabel(/\d+:\d\d on the way$/);
  const now = await time.getAttribute('aria-label');
  await expect(time).not.toHaveAttribute('aria-label', now!);
});

test('the Frost takes the beast before our eyes, and only then there is something to read', async ({ page }) => {
  test.slow();
  // The picture tells this at its own pace, and after 40 seconds the last page comes anyway. A small window
  // is painted fast enough for that, even where no graphics card helps and other tests run beside it.
  await page.setViewportSize({ width: 1024, height: 640 });
  const frozen = scene('frozen', 12, (events, hud) => ends('beast_died')(events) && hud().outcome!.cause === 'frost');
  const { name } = frozen.hud.beast;
  await playFile(page, frozen);
  await expect(controls(page, name)).not.toBeInViewport({ timeout: 15_000 });
  const words = page.getByText('It still looks towards the valley.');
  const end = page.getByRole('dialog', { name: `Farewell, ${name}` });
  // Whoever was still trying to save it does not cut it short.
  await page.keyboard.press('c');
  await page.waitForTimeout(1_000);
  await expect(words).toBeHidden();
  await expect(end).toBeHidden();
  await expect(words).toBeVisible({ timeout: 60_000 });
  await expect(end).toBeHidden();
  await expect(end.getByText(/did not let go\.$/)).toBeVisible({ timeout: 20_000 });
});

// Without a player nobody lives for long, but most of the time the beast dies first. Not in
// these worlds, and one of them is left whatever the balance: `colossus list "does nothing"`.
const worlds = [0, 1, 3, 10, 17, 24, 31, 38, 42, 45, 49, 53];
const abandoned = () =>
  firstOf(
    worlds.map((world) => `bot-${world}`),
    (seed) => sceneAfter(beginning(seed), 'abandoned', 30, ends('abandoned')),
  );

test('lose everybody, read their names and set out again', async ({ page }) => {
  const defeat = abandoned();
  await playFile(page, defeat);
  await expect(page.getByRole('heading', { name: 'Nobody' })).toBeVisible();
  // Nobody presses a key: the end comes by itself.
  const end = page.getByRole('dialog', { name: 'The back is empty' });
  await expect(end).toBeVisible({ timeout: 10_000 });
  await readBook(page, defeat.hud);
  await expect(end.getByRole('button', { name: 'Travel on' })).toBeHidden();
  // Nobody closes the last page by hammering on Esc, and Space does not begin anything.
  for (let i = 0; i < 8; i++) await page.keyboard.press('Escape');
  await page.keyboard.press('Space');
  await expect(end).toBeVisible();
  await end.getByRole('button', { name: 'New journey' }).click();
  await button(page, 'Set out').click();
  await expect(page.getByText('Any key to begin')).toBeVisible();
});

test('whoever has lost takes up the trail, and hears why if that does not work', async ({ page }) => {
  const defeat = abandoned();
  await playFile(page, defeat);
  const end = page.getByRole('dialog', { name: 'The back is empty' });
  const takeUp = end.getByRole('button', { name: /^Take up the trail/ });
  await expect(takeUp).toBeVisible({ timeout: 30_000 });
  // Just this once nothing can be read.
  await page.evaluate(() => {
    const { get } = IDBObjectStore.prototype;
    IDBObjectStore.prototype.get = () => {
      IDBObjectStore.prototype.get = get;
      throw new DOMException('gone', 'UnknownError');
    };
  });
  await takeUp.click();
  await expect(end.getByText('The browser does not allow saving here')).toBeVisible();
  await takeUp.click();
  await expect(end).toBeHidden();
  await expect(controls(page, defeat.hud.beast.name)).toBeInViewport({ ratio: 1 });
});
