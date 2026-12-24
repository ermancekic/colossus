import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { colossus, replay, type Trace } from '../support/trace.ts';

const generated = fileURLToPath(new URL('../../web/src/generated/', import.meta.url));

test('Chrome plays the same games as the native simulation', async ({ page }) => {
  const trace = JSON.parse(colossus('trace', '--short')) as Trace;
  // An empty page with nothing but the wasm package: the build does not offer it separately.
  await page.route('**/simulation/', (route) => route.fulfill({ contentType: 'text/html', body: '' }));
  await page.route('**/simulation/colossus*', (route) =>
    route.fulfill({ path: generated + new URL(route.request().url()).pathname.split('/').at(-1)! }),
  );
  await page.goto('/simulation/');
  const hashes = await page.evaluate<string[][]>(`(async () => {
    const wasm = await import('/simulation/colossus.js');
    await wasm.default({ module_or_path: '/simulation/colossus_bg.wasm' });
    return (${replay.toString()})(wasm.Game, ${JSON.stringify(trace)});
  })()`);
  expect(hashes).toEqual(trace.games.map((game) => game.hashes));
});
