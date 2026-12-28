import { beforeAll, expect, test } from 'vitest';
import { createSession } from '../../web/src/game/session';
import type { BuildingKind, Hud, Pace } from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';
import { STEPS, type StepId } from '../../web/src/ui/settings';
import { asksFor, doneOf, stepOf, targetsOf, toldBy, type Busy } from '../../web/src/ui/play/steps';
import { loadSimulation } from '../support/simulation';

beforeAll(loadSimulation);

const FREE: Busy = { building: false, placing: false };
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

/** Somebody who has never played: does what the cards say, takes the first way and the first answer, and nothing else. */
function follow(seed: string, ticks: number): Pupil {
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
    if (hud.route.fork?.choice === null) session.send({ do: 'choose_route', option: 0 });
    if (hud.encounter?.state === 'open') {
      const { choices } = hud.encounter;
      session.send({ do: 'decide', choice: choices.findIndex(({ blocked }) => !blocked) });
    }
    const step = stepOf(hud, FREE, [...known]);
    if (step !== (told.at(-1) ?? null)) since = hud.tick;
    if (step === null) continue;
    if (step !== told.at(-1)) told.push(step);
    if (hud.tick - since < READS) continue;
    // Whoever has not managed it reads the card again.
    since = hud.tick;
    const asks = asksFor(step, hud, (kind) => roomFor(session, kind).length > 0);
    const [target] = targetsOf(step, hud, FREE, asks);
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

test('where the back is full the first steps ask for a High Deck, and then for what they meant', () => {
  const session = createSession({ seed: 'full', beast_name: 'Heather', known: [] });
  const hud = session.hud.get();
  const armed = { ...hud, stores: { ...hud.stores, amounts: [40, 10, 40, 4] } } as Hud;
  expect(asksFor('watch', armed, () => true)).toBe('guardhouse');
  expect(asksFor('watch', armed, (kind) => kind === 'nest')).toBe('nest');
  expect(asksFor('watch', armed, () => false)).toBe('deck');
  expect(targetsOf('watch', armed, FREE, 'deck')).toEqual(['card-deck', 'group-live', 'build']);
  expect(targetsOf('watch', armed, { building: true, placing: true }, 'deck')).toEqual(['balance']);
  // Without stone nobody is sent to a building that cannot be paid.
  expect(asksFor('watch', { ...armed, stores: { ...armed.stores, amounts: [40, 0, 40, 4] } }, () => true)).toBe('nest');
  expect(asksFor('rest', armed, () => false)).toBeNull();
});
