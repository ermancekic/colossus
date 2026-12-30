import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, test } from 'vitest';
import { Game } from '../../web/src/generated/colossus';
import { Ear } from '../../web/src/world/life/ear';
import { loadSimulation } from '../support/simulation';
import { colossus, replay, type Trace, uncovered } from '../support/trace';

let trace: Trace;

// Generous, because the command line tool may have to be compiled first.
beforeAll(async () => {
  await loadSimulation();
  trace = JSON.parse(colossus('trace')) as Trace;
}, 300_000);

test('native and wasm play the same games, with every command and every danger', { timeout: 300_000 }, () => {
  const played = replay(Game, trace);
  expect(played.hashes).toEqual(trace.games.map((game) => game.hashes));
  expect(uncovered(played), 'never came up in any game').toEqual([]);
});

test('whatever happens somewhere is heard right there', { timeout: 300_000 }, () => {
  type Heard = ConstructorParameters<typeof Ear>;
  let sides: number[] = [];
  // Whoever is meant is asked where they are. The bowl is struck for the whole town.
  const beside = 0.5;
  const sound = (name: string, x = 0) => void (name === 'town/knell' || sides.push(x));
  const known = { get: () => ({ x: beside, root: { x: beside } }) };
  const ear = new Ear(
    { sound, beast: { mouth: { x: 0 } }, freezing: { age: -1 } } as unknown as Heard[0],
    { town: known, people: known, land: () => 'meadow' } as unknown as Heard[1],
  );
  const placed = new Set<string>();
  const elsewhere = new Set<string>();
  replay(Game, trace, (event) => {
    sides = [];
    ear.hear(event);
    if (!('x' in event) || sides.length === 0) return;
    placed.add(event.ev);
    if (!sides.some((x) => x === beside || x === event.x / 1000)) elsewhere.add(`${event.ev} at ${sides}`);
  });
  expect([...elsewhere]).toEqual([]);
  expect([...placed]).toEqual(expect.arrayContaining(['delivered', 'building_lost', 'burnt_for_road']));
});

test('no picture takes the thousandths of an event for units', () => {
  const world = fileURLToPath(new URL('../../web/src/world', import.meta.url));
  const raw = readdirSync(world, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.ts'))
    .flatMap((file) =>
      readFileSync(join(world, file), 'utf8')
        .split('\n')
        .map((line) => `${file}: ${line.trim()}`),
    )
    .filter((line) => /\bevent\.x\b(?! \/ 1000)/.test(line));
  expect(raw).toEqual([]);
});
