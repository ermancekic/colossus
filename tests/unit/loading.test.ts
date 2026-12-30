/** A picture on its way to the game, over a line that is not always there. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { ALL_SPRITES } from '../../web/src/assets/manifest';
import { loadPicture } from '../../web/src/world/textures';

const spec = ALL_SPRITES.find(({ tags }) => !tags)!;
const there = () => new Response('picture');
const status = (code: number) => () => new Response(null, { status: code });
const cut = () => Promise.reject(new TypeError('Failed to fetch'));

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('createImageBitmap', async () => ({ width: spec.w, height: spec.h }));
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test.each([
  ['comes at once', [there], 1, true],
  ['comes after the line was cut', [cut, there], 2, true],
  ['comes after the server has stumbled', [status(503), there], 2, true],
  ['is asked for only twice', [cut, cut], 2, false],
  ['that is not there is not asked for again', [status(404)], 1, false],
])('a picture %s', async (_, answers, asked, comes) => {
  const ask = vi.fn();
  for (const answer of answers) ask.mockImplementationOnce(async () => answer());
  vi.stubGlobal('fetch', ask);
  const loaded = loadPicture(spec).then(
    () => true,
    () => false,
  );
  await vi.runAllTimersAsync();
  expect(await loaded).toBe(comes);
  expect(ask).toHaveBeenCalledTimes(asked);
});
