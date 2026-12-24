import { beforeAll, expect, test } from 'vitest';
import { Game } from '../../web/src/generated/colossus';
import { loadSimulation } from '../support/simulation';
import { colossus, replay, type Trace } from '../support/trace';

beforeAll(loadSimulation);

// Generous, because the command line tool may have to be compiled first.
test('native and wasm play the same games', { timeout: 300_000 }, () => {
  const trace = JSON.parse(colossus('trace')) as Trace;
  expect(trace.games.length).toBeGreaterThan(3);
  expect(replay(Game, trace)).toEqual(trace.games.map((game) => game.hashes));
});
