import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, test } from 'vitest';
import { createSession } from '../../web/src/game/session';
import type { BuildingKind, Hud, Pace, SiteHud } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
import { STEPS, type StepId } from '../../web/src/ui/settings';
import {
  asksFor,
  buildsAny,
  doneOf,
  stepOf,
  type Survey,
  surveyOf,
  targetsOf,
  toldBy,
  wordsOf,
  type Busy,
} from '../../web/src/ui/play/steps';
import { edited, read } from '../support/journeys';
import { loadSimulation } from '../support/simulation';

beforeAll(loadSimulation);

const FREE: Busy = { building: false, placing: false };
const CHOOSING: Busy = { building: true, placing: false };
const PLACING: Busy = { building: true, placing: true };
/** Ticks until somebody has read a card and does what it says. */
const READS = 50;

const roomFor = (session: GameSession, kind: BuildingKind) =>
  session.placement(kind).spots.filter(({ blocked }) => !blocked);

/** Presses what the arrow points at, and puts a building where it tips the beam the least. */
function press(session: GameSession, target: string): void {
  const [, what, which] = /^(\w+)-?(.*)$/.exec(target)!;
  if (what === 'site') session.send({ do: 'mark_site', site: Number(which), on: true });
  else if (what === 'pace') session.send({ do: 'set_pace', pace: which as Pace });
  else if (what === 'scratch') session.send({ do: 'pet' });
  else {
    const kind = which as BuildingKind;
    const best = roomFor(session, kind).toSorted((a, b) => Math.abs(a.lean) - Math.abs(b.lean))[0];
    if (best) session.send({ do: 'build', kind, col: best.col, level: best.level });
  }
}

interface Pupil {
  /** Everything that was told, in this order. */
  readonly told: readonly StepId[];
  readonly joined: number;
  /** The least lead of the way, in ticks. */
  readonly least: number;
  readonly hud: Hud;
}

/**
 * Somebody who has never played: does what the cards say, takes the first way and the first answer,
 * and nothing else but to gather once they know how. `reads`: ticks until then.
 */
function follow(seed: string, ticks: number, reads = READS): Pupil {
  const session = createSession({ seed, beast_name: 'Heather', known: [] });
  const known = new Set<StepId>();
  const told: StepId[] = [];
  let joined = 0;
  let least = Infinity;
  let since = 0;
  session.onEvents((events) => {
    for (const event of events) {
      const step = toldBy(event);
      if (step) known.add(step);
      if (event.ev === 'joined') joined += event.names.length;
    }
  });
  while (known.size < STEPS.length && session.hud.get().tick < ticks && session.hud.get().outcome === null) {
    session.advance(200);
    const hud = session.hud.get();
    least = Math.min(least, hud.frost.lead);
    for (const step of doneOf(hud, [...known])) known.add(step);
    const next = hud.route.sites.find(
      ({ chance, marked, kind }) => chance === 'now' && !marked && kind !== 'travellers',
    );
    if (known.has('on') === false && known.has('gather') && next && reads > READS)
      session.send({ do: 'mark_site', site: next.id, on: true });
    if (hud.route.fork?.choice === null) session.send({ do: 'choose_route', option: 0 });
    if (hud.encounter?.state === 'open') {
      const { choices } = hud.encounter;
      session.send({ do: 'decide', choice: choices.findIndex(({ blocked }) => !blocked) });
    }
    const survey = surveyOf(session);
    const step = stepOf(hud, FREE, [...known], survey, told);
    if (step !== (told.at(-1) ?? null)) since = hud.tick;
    if (step === null) continue;
    if (step !== told.at(-1)) told.push(step);
    if (hud.tick - since < reads) continue;
    // Whoever has not managed it reads the card again.
    since = hud.tick;
    const [target] = targetsOf(step, hud, FREE, asksFor(step, hud, survey));
    if (target) press(session, target);
    else STEPS.forEach((id) => known.add(id));
  }
  return { told, joined, least, hud: session.hud.get() };
}

test('whoever only does what the first steps say gets a town that lives, whatever the road', () => {
  for (let i = 0; i < 30; i++) {
    const seed = `first ${i}`;
    const { told, joined, least, hud } = follow(seed, 4_000);
    // Nothing is forgotten, and nothing flickers: a crew that climbs down interrupts one of them, and that is all.
    expect(told.at(-1), seed).toBe('end');
    expect(new Set(told), seed).toEqual(new Set(STEPS));
    expect(told.length, seed).toBeLessThanOrEqual(STEPS.length + 1);
    expect(joined, seed).toBeGreaterThan(0);
    expect(hud.people.count, seed).toBeGreaterThan(6);
    expect(hud.people.beds, seed).toBeGreaterThanOrEqual(hud.people.count);
    expect(least, seed).toBeGreaterThan(900);
  }
}, 30_000);

test('whoever takes their time, or minds none of it, is not told something else all the time', () => {
  for (let i = 0; i < 10; i++) {
    const slow = follow(`slow ${i}`, 6_000, 3 * READS);
    expect(new Set(slow.told).size, slow.told.join(' ')).toBeGreaterThanOrEqual(STEPS.length - 1);
    expect(slow.told.length, slow.told.join(' ')).toBeLessThanOrEqual(STEPS.length + 4);
    const deaf = follow(`deaf ${i}`, 6_000, Infinity);
    expect(deaf.told.length, deaf.told.join(' ')).toBeLessThanOrEqual(STEPS.length + 1);
  }
}, 30_000);

/** What the back has room for, and what can be paid. */
const survey =
  (room: readonly BuildingKind[], paid: readonly BuildingKind[]): Survey =>
  (kind) => ({ room: room.includes(kind), paid: paid.includes(kind) });
const FIGHT: readonly BuildingKind[] = ['guardhouse', 'nest'];
const ALL: readonly BuildingKind[] = [...FIGHT, 'tent', 'deck'];

const begun = () => createSession({ seed: 'steps', beast_name: 'Heather', known: [] }).hud.get();
/** Somebody waits by the road. */
const met = (hud: Hud, room: boolean): Hud => {
  const camp: SiteHud = {
    ...hud.route.sites[0]!,
    id: 77,
    kind: 'travellers',
    ahead: 900,
    chance: 'now',
    marked: false,
  };
  return { ...hud, people: { ...hud.people, room }, route: { ...hud.route, sites: [camp] } };
};

test('a building is asked for only where it can be put up now, and a High Deck where there is no room', () => {
  const hud = begun();
  expect(asksFor('watch', hud, survey(ALL, ALL))).toBe('guardhouse');
  expect(asksFor('watch', hud, survey(ALL, ['nest', 'deck']))).toBe('nest');
  expect(asksFor('watch', hud, survey(['nest', 'deck'], ALL))).toBe('nest');
  expect(asksFor('watch', hud, survey(['deck'], ALL))).toBe('deck');
  // Nobody is sent for something that cannot be paid yet, and not for a deck either while there is room.
  expect(asksFor('watch', hud, survey(ALL, ['deck']))).toBeNull();
  expect(asksFor('watch', hud, survey(['deck'], FIGHT))).toBeNull();
  expect(asksFor('watch', hud, survey([], ALL))).toBeNull();
  expect(asksFor('rest', hud, survey([], []))).toBeNull();
  const known: StepId[] = ['gather', 'rest', 'on'];
  expect(stepOf(hud, FREE, known, survey(ALL, ALL))).toBe('tent');
  expect(stepOf(hud, FREE, known, survey(ALL, []))).toBeNull();
  expect(stepOf(met(hud, false), FREE, [...known, 'tent', 'beast'], survey(ALL, []))).toBeNull();
  expect(stepOf(met(hud, true), FREE, [...known, 'tent', 'beast'], survey(ALL, []))).toBe('people');
});

test('the card speaks of what the arrow shows', () => {
  const says = (id: StepId, hud: Hud, busy: Busy, can: Survey) => {
    const asks = asksFor(id, hud, can);
    const words = wordsOf({ id, done: false, asks }, busy, { homeless: 0, beast: 'Heather', left: 8 });
    return { asks, words: words.join(' '), first: targetsOf(id, hud, busy, asks)[0]! };
  };
  const [waits, crowded] = [met(begun(), true), met(begun(), false)];
  for (const busy of [FREE, CHOOSING]) {
    const { words, first } = says('people', waits, busy, survey(ALL, ALL));
    expect([words, first]).toEqual([expect.stringMatching(/Somebody waits .*Click them/), 'site-77']);
  }
  expect(says('people', crowded, FREE, survey(ALL, ALL)).words).toMatch(/need a bed first.*Open the buildings/);
  for (const [id, hud] of [
    ['tent', waits],
    ['people', crowded],
    ['watch', waits],
  ] as const)
    for (const room of [ALL, ['nest', 'deck'], ['deck']] as const) {
      const { asks, words, first } = says(id, hud, CHOOSING, survey(room, ALL));
      expect(first).toBe(`card-${asks}`);
      expect(words, first).toContain(t.buildings[asks!]);
      expect(says(id, hud, PLACING, survey(room, ALL)).first).toBe('balance');
    }
});

test('the last card counts the stretches that are left', () => {
  const says = (left: number) =>
    wordsOf({ id: 'end', done: true, asks: null }, FREE, { homeless: 0, beast: 'Heather', left });
  expect(says(8)[1]).toMatch(/^Eight stretches to the Sunvale/);
  expect(says(5)[1]).toMatch(/^Five stretches to the Sunvale/);
  expect(says(1)[1]).toMatch(/^One stretch to the Sunvale/);
});

test('the cards close with the last thing that can be put up, not with the one after it', () => {
  const tent = createSession({ seed: 'cards', beast_name: 'Heather', known: [] }).catalog.buildings.find(
    ({ kind }) => kind === 'tent',
  )!;
  const left = (tents: number) => {
    const session = edited(read('full-town'), ({ stores }) => {
      stores.amounts = tent.cost.map((price) => price * tents) as typeof stores.amounts;
    });
    const seen: boolean[] = [];
    session.onEvents((events) => {
      if (events.some(({ ev }) => ev === 'building_placed')) seen.push(buildsAny(session));
    });
    for (let i = 0; i < tents; i++) press(session, 'card-tent');
    return seen;
  };
  expect(left(1)).toEqual([false]);
  expect(left(2)).toEqual([true, false]);
});

test('whatever the arrow points at is there', () => {
  const ui = fileURLToPath(new URL('../../web/src/ui', import.meta.url));
  const source = readdirSync(ui, { recursive: true, encoding: 'utf8' })
    .filter((file) => file.endsWith('.tsx'))
    .map((file) => readFileSync(join(ui, file), 'utf8'))
    .join('\n');
  // Some carry a number or a kind in their name.
  const marks = [...source.matchAll(/data-teach=(?:"([\w-]+)"|\{`([\w-]+)\$\{)/g)].map(
    ([, whole, begins]) => whole ?? begins!,
  );
  const targets = STEPS.flatMap((id) =>
    [FREE, PLACING].flatMap((busy) =>
      targetsOf(id, met(begun(), false), busy, asksFor(id, met(begun(), false), survey(ALL, ALL))),
    ),
  );
  expect(new Set(targets).size).toBeGreaterThan(8);
  for (const target of targets)
    expect(
      marks.some((mark) => (mark.endsWith('-') ? target.startsWith(mark) : target === mark)),
      target,
    ).toBe(true);
});

test('whoever has come far already is only told how to go on', () => {
  const hud = begun();
  const far = { ...hud, route: { ...hud.route, leg: 3 } };
  expect(stepOf(far, FREE, [], survey(ALL, ALL))).toBe('end');
  expect(stepOf(far, FREE, ['end'], survey(ALL, ALL))).toBeNull();
});
