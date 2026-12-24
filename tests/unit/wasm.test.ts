import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { Game, initSync } from '../../web/src/generated/colossus';

test('the wasm package runs in Node', () => {
  initSync({ module: readFileSync(new URL('../../web/src/generated/colossus_bg.wasm', import.meta.url)) });
  const game = new Game(JSON.stringify({ seed: '1', beast_name: 'Zottel' }));
  const before = game.hash();
  game.step(10);
  expect(game.hash()).not.toBe(before);
});
