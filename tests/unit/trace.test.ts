import { beforeAll, expect, test } from 'vitest';
import { Game } from '../../web/src/generated/colossus';
import { loadSimulation } from '../support/simulation';
import { colossus, replay, type Trace, uncovered } from '../support/trace';

beforeAll(loadSimulation);

// Generous, because the command line tool may have to be compiled first.
test('native and wasm play the same games, with every command and every danger', { timeout: 300_000 }, () => {
  const trace = JSON.parse(colossus('trace')) as Trace;
  const played = replay(Game, trace);
  expect(played.hashes).toEqual(trace.games.map((game) => game.hashes));
  expect(uncovered(played), 'never came up in any game').toEqual([]);
});
