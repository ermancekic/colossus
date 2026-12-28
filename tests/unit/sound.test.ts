import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, test, vi } from 'vitest';
import { ORDERS } from '../../scripts/sound/orders';
import { BIOME } from '../../web/src/generated/types';
import { sounds, type Volumes } from '../../web/src/sound';
import { plotOf } from '../../web/src/sound/accompany';
import { CUTS, type SoundName } from '../../web/src/sound/cuts';
import { goesRound, type Piece } from '../../web/src/sound/deck';
import { gainOf, LOUDEST } from '../../web/src/sound/desk';
import { MIX } from '../../web/src/sound/mix';
import { calmPiece, Conductor, inTurn, urgentPiece, type Plot } from '../../web/src/sound/score';
import { edited, read } from '../support/journeys';
import { loadSimulation } from '../support/simulation';

beforeAll(loadSimulation);

const root = fileURLToPath(new URL('../..', import.meta.url));
const folder = join(root, 'web/public/sound');
const names = Object.keys(CUTS) as SoundName[];

/** Everything the game can say, so that no sound is made for nothing. */
const sources = readdirSync(join(root, 'web/src'), { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.tsx?$/.test(file) && !/generated|sound.(cuts|mix)/.test(file))
  .map((file) => readFileSync(join(root, 'web/src', file), 'utf8'))
  .join('\n');

// ------------------------------------------------------- the recordings

test('the recordings are all there, and nothing else is', () => {
  const files = readdirSync(folder, { recursive: true, encoding: 'utf8' }).map((file) => file.replaceAll('\\', '/'));
  expect(files.filter((file) => file.endsWith('.mp3')).sort()).toEqual(names.map((name) => `${name}.mp3`).sort());
  expect(ORDERS.map(({ name }) => name).sort()).toEqual([...names].sort());
});

test('no recording was made for nothing', () => {
  const lands = new Set<string>(BIOME.map((biome) => `music/${biome}`));
  const unused = names.filter(
    (name) => !lands.has(name) && !/^music\/red-\d$/.test(name) && !RegExp(`['"]${name}['"]`).test(sources),
  );
  expect(unused).toEqual([]);
});

test('the takes of a recording lie one after the other', () => {
  for (const name of names) {
    let end = 0;
    for (const [start, length] of CUTS[name] as readonly (readonly [number, number])[]) {
      expect(start, name).toBeGreaterThanOrEqual(end);
      expect(length, name).toBeGreaterThan(0.05);
      end = start + length;
    }
  }
});

test('no recording takes longer to fetch than somebody waits', () => {
  const size = (name: SoundName) => statSync(join(folder, `${name}.mp3`)).size / 1024;
  for (const name of names) expect(size(name), name).toBeLessThan(name.startsWith('music/') ? 2_300 : 700);
  expect(names.reduce((sum, name) => sum + size(name), 0) / 1024).toBeLessThan(45);
  expect(existsSync(folder)).toBe(true);
});

test('only what was made for it goes round', () => {
  for (const { name, kind } of ORDERS)
    if (name.startsWith('music/')) expect(goesRound(name as Piece), name).toBe(kind === 'round');
});

// -------------------------------------------------------------- the mix

test('music, world and interface have their own slider', () => {
  for (const name of names) {
    if (name.startsWith('ui/')) expect(MIX[name].bus, name).toBe('ui');
    if (name.startsWith('music/')) expect(MIX[name].bus, name).toBe('music');
    if (name.startsWith('air/')) expect(MIX[name].bus, name).toBe('world');
  }
});

test('a slider is silent at its left end and as loud as recorded at the right one', () => {
  expect(gainOf(0)).toBe(0);
  expect(gainOf(LOUDEST)).toBe(1);
  for (let step = 1; step <= LOUDEST; step++) expect(gainOf(step)).toBeGreaterThan(gainOf(step - 1));
});

test('what cannot be heard is known beforehand', () => {
  const hears = (volumes: Volumes) => {
    sounds.volumes = volumes;
    return (['music', 'world', 'ui'] as const).filter((bus) => sounds.hears(bus));
  };
  expect(hears({ music: 0, world: 5, ui: 5, on: true })).toEqual(['world', 'ui']);
  expect(hears({ music: 5, world: 5, ui: 5, on: false })).toEqual([]);
});

const WALK: Plot = {
  shot: 'play',
  outcome: null,
  leg: 2,
  biome: 'highland',
  last: false,
  night: false,
  stage: 0,
  fight: false,
  wyrm: false,
  dread: false,
  coming: null,
  frost: 90,
  circle: false,
};

// ------------------------------------------------------------ the music

test('the music fits the worst that happens', () => {
  expect(urgentPiece(WALK, null)).toBeNull();
  expect(urgentPiece({ ...WALK, frost: 12 }, null)).toBe('music/frost');
  expect(urgentPiece({ ...WALK, frost: 12, fight: true }, null)).toBe('music/battle');
  expect(urgentPiece({ ...WALK, frost: 12, fight: true, wyrm: true }, null)).toBe('music/wyrm');
  // Nobody is meant to fight those, and drums would say so.
  expect(urgentPiece({ ...WALK, dread: true }, null)).toBe('music/frost');
  // It does not come and go while the frost is just about there.
  expect(urgentPiece({ ...WALK, frost: 25 }, null)).toBeNull();
  expect(urgentPiece({ ...WALK, frost: 25 }, 'music/frost')).toBe('music/frost');
});

test('in peace it goes with the land, the hour and what the beast has become', () => {
  for (const biome of BIOME) expect(calmPiece({ ...WALK, biome }, [])).toBe(`music/${biome}`);
  expect(calmPiece({ ...WALK, night: true }, [])).toBe('music/night');
  expect(calmPiece({ ...WALK, night: true }, ['music/night'])).toBe('music/highland');
  expect(calmPiece({ ...WALK, stage: 2, night: true }, [])).toBe('music/red-2');
  expect(calmPiece({ ...WALK, last: true }, [])).toBe('music/last');
  expect(calmPiece({ ...WALK, last: true }, ['music/last'])).toBe('music/highland');
  expect(calmPiece({ ...WALK, shot: 'title' }, ['music/title'])).toBe('music/title');
});

test('where there are two pieces they take turns', () => {
  expect(inTurn('music/meadow', [])).toBe('music/meadow');
  expect(inTurn('music/meadow', ['music/meadow', 'music/night'])).toBe('music/meadow-2');
  expect(inTurn('music/meadow', ['music/meadow', 'music/meadow-2', 'music/battle'])).toBe('music/meadow');
  expect(inTurn('music/ruins', ['music/ruins'])).toBe('music/ruins');
});

/** A deck that plays whatever is asked for, until somebody lifts the needle. */
const deck = () => {
  const played: Piece[] = [];
  const self = {
    piece: null as Piece | null,
    play: vi.fn((piece: Piece) => {
      if (self.torn) return Promise.resolve(false);
      self.piece = piece;
      played.push(piece);
      return Promise.resolve(true);
    }),
    /** Nothing can be fetched. */
    torn: false,
    stop: vi.fn(() => void (self.piece = null)),
    expect: vi.fn(),
    played,
  };
  return self;
};
/** Lets so many seconds pass in the steps in which the game asks. */
const pass = (conductor: Conductor, plot: Plot, seconds: number) => {
  for (let i = 0; i < seconds * 4; i++) conductor.update(plot, 0.25);
};

test('it leaves room for the land between two pieces', () => {
  const record = deck();
  const conductor = new Conductor(record, () => 0.5);
  pass(conductor, WALK, 3);
  expect(record.played).toEqual(['music/highland']);
  pass(conductor, WALK, 60);
  expect(record.played).toHaveLength(1);
  record.piece = null;
  pass(conductor, WALK, 20);
  expect(record.played).toHaveLength(1);
  pass(conductor, WALK, 60);
  expect(record.played).toEqual(['music/highland', 'music/highland-2']);
});

test('it breaks off for a fight, and comes back only after a while', () => {
  const record = deck();
  const conductor = new Conductor(record, () => 0);
  pass(conductor, WALK, 3);
  pass(conductor, { ...WALK, coming: 'fight' }, 5);
  expect(record.expect).toHaveBeenCalledWith('music/battle');
  expect(record.played).toEqual(['music/highland']);
  pass(conductor, { ...WALK, fight: true }, 20);
  expect(record.played).toEqual(['music/highland', 'music/battle']);
  // The next one is on the rope already.
  pass(conductor, WALK, 2);
  pass(conductor, { ...WALK, fight: true }, 5);
  expect(record.played).toHaveLength(2);
  pass(conductor, WALK, 6);
  expect(record.piece).toBeNull();
  pass(conductor, WALK, 20);
  expect(record.played.at(-1)).toBe('music/highland-2');
  // The next fight does not sound like the last one, and what is fetched for it is what is played.
  pass(conductor, { ...WALK, coming: 'fight' }, 5);
  expect(record.expect).toHaveBeenLastCalledWith('music/battle-2');
  pass(conductor, { ...WALK, fight: true }, 5);
  expect(record.played.at(-1)).toBe('music/battle-2');
});

test('a piece that cannot be fetched is left alone for a while, and is still to come', async () => {
  const record = deck();
  record.torn = true;
  const conductor = new Conductor(record, () => 0);
  for (let i = 0; i < 60 * 4; i++) {
    conductor.update(WALK, 0.25);
    await Promise.resolve();
  }
  expect(record.play.mock.calls.length).toBeGreaterThan(1);
  expect(record.play.mock.calls.length).toBeLessThan(5);
  record.torn = false;
  pass(conductor, WALK, 30);
  expect(record.played).toEqual(['music/highland']);
});

test('whoever switches it off hears nothing any more, and it begins anew once it is switched on', () => {
  const record = deck();
  const conductor = new Conductor(record, () => 0);
  pass(conductor, WALK, 5);
  expect(record.piece).toBe('music/highland');
  for (let i = 0; i < 40; i++) conductor.update(null, 0.25);
  expect(record.piece).toBeNull();
  expect(record.stop).toHaveBeenCalledTimes(1);
  expect(record.played).toEqual(['music/highland']);
  pass(conductor, WALK, 5);
  expect(record.played).toEqual(['music/highland', 'music/highland']);
});

test('it does not run from the frost for minutes', () => {
  const record = deck();
  const conductor = new Conductor(record, () => 0);
  const chased = { ...WALK, frost: 10 };
  pass(conductor, chased, 60);
  expect(record.piece).toBe('music/frost');
  pass(conductor, chased, 30);
  expect(record.piece).not.toBe('music/frost');
  pass(conductor, chased, 90);
  expect(record.piece).toBe('music/frost');
});

test('it tells beginning and end once', () => {
  const record = deck();
  const conductor = new Conductor(record, () => 0);
  pass(conductor, { ...WALK, shot: 'opening' }, 5);
  pass(conductor, WALK, 5);
  expect(record.played).toEqual(['music/begin']);
  record.piece = null;
  pass(conductor, WALK, 15);
  expect(record.played).toEqual(['music/begin', 'music/highland']);
  pass(conductor, { ...WALK, outcome: 'arrived' }, 5);
  record.piece = null;
  pass(conductor, { ...WALK, outcome: 'arrived' }, 60);
  expect(record.played.slice(2)).toEqual(['music/arrival']);
});

test('it plays to the stories by the fire', () => {
  const record = deck();
  const conductor = new Conductor(record, () => 0);
  pass(conductor, { ...WALK, night: true }, 3);
  pass(conductor, { ...WALK, night: true, circle: true }, 20);
  expect(record.played).toEqual(['music/night', 'music/fire']);
});

const open = (name: string) => edited(read(name), () => {});

test('it hears a battle, and a wyrm', () => {
  const battle = open('battle');
  expect(plotOf(battle.hud.get(), 'play', false).fight).toBe(true);
  const wyrm = open('wyrm');
  expect(plotOf(wyrm.hud.get(), 'play', false)).toMatchObject({ wyrm: true });
  battle.dispose();
  wyrm.dispose();
});

test('it hears nothing at all while the town only walks', () => {
  const town = open('full-town');
  const plot = plotOf(town.hud.get(), 'play', false);
  expect(urgentPiece(plot, null)).toBeNull();
  town.dispose();
});
