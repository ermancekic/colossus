/** The Fallen City in the picture: its houses, its noise and the silence in it. */
import { readFileSync } from 'node:fs';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { FrontSlot, FRONTSLOT_STRIDE, Head } from '../../web/src/generated/layout';
import type { Moment } from '../../web/src/world/scene';
import { Breath } from '../../web/src/world/light/breath';
import { foes, sites, street } from '../../web/src/assets/manifest';
import { FOE_ACT, FOE_KIND, type FoeAct, type FoeKind } from '../../web/src/generated/types';
import { COATS, INDOORS } from '../../web/src/world/life/coats';
import { Noises } from '../../web/src/world/life/noises';
import { atDoor } from '../../web/src/world/life/street';
import { edited, inTheRuins, read, type Ruins, type State } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';
import { stage } from '../support/stage';

const FULL = 1_000_000;
const save = read('full-town');
const city = (ruins: Partial<Ruins>, change: (state: State) => void = () => {}) =>
  edited(save, (state) => {
    inTheRuins(state, ruins);
    change(state);
  });

let screen: Screen;
beforeAll(async () => {
  await loadSimulation();
  screen = await openScreen();
});

describe('the street can be drawn', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  beforeEach(() => errors.mockClear());
  // Whatever fails is left out of the picture and told to the console.
  afterEach(() => expect(errors.mock.calls).toEqual([]));

  const states: Record<string, Partial<Ruins>> = {
    'while everybody sleeps': { stir: 0, beds: 30 },
    'while they turn over': { stir: 450_000, beds: 30 },
    'just before they get up': { stir: FULL, beds: 30 },
    'in the middle of the night they are up': { stir: 900_000, awake: true, beds: 30 },
    'when nobody is left': { stir: 0, empty: true },
  };
  for (const [when, ruins] of Object.entries(states)) {
    test.each([0, 3])(`${when}, red in stage %i`, (stage) => {
      const session = city(ruins, ({ red }) => Object.assign(red, { level: (FULL / 3) * stage, stage }));
      expect(session.frame.current[Head.FrontsLen], 'houses along the street').toBeGreaterThan(1);
      screen.show(session);
      screen.run(9_000);
    });
  }

  test('while everybody holds their breath, and when they let it go', () => {
    const session = city({ stir: FULL, awake: true, beds: 30 });
    screen.show(session);
    session.send({ do: 'set_pace', pace: 'rest' });
    session.send({ do: 'brace', on: true });
    screen.run(6_000);
    expect(session.frame.current[Head.Breath]).toBe(1);
    session.send({ do: 'brace', on: false });
    screen.run(3_000);
    expect(session.frame.current[Head.Breath]).toBe(0);
  });
});

test('it can be seen who is loud', () => {
  const make = vi.spyOn(Noises.prototype, 'make');
  const session = city({ stir: 0, beds: 30 });
  screen.show(session);
  const heard = (milliseconds: number) => {
    make.mockClear();
    screen.run(milliseconds);
    return new Set(make.mock.calls.map(([noise]) => noise));
  };
  session.send({ do: 'set_pace', pace: 'steady' });
  screen.run(6_000);
  expect(heard(4_000)).toContain('step');
  session.send({ do: 'set_pace', pace: 'fast' });
  screen.run(4_000);
  expect(heard(4_000)).toContain('gallop');
  session.send({ do: 'set_pace', pace: 'rest' });
  screen.run(12_000);
  expect(heard(3_000)).not.toContain('step');
  make.mockRestore();
});

test('a foe is in a door only where there is one', () => {
  const current = new Int32Array(200);
  const doors = [100_000, 300_000];
  [current[Head.FrontsAt], current[Head.FrontsLen]] = [120, doors.length];
  doors.forEach((x, i) => (current[120 + i * FRONTSLOT_STRIDE + FrontSlot.Door] = x));
  const frame = { current, previous: current, alpha: 0, serial: 0 };
  const isDoor = (goal: number | null) => (x: number) => atDoor({ frame, goal }, x);
  // Three of them come out one behind the other.
  expect([100, 105, 110, 300].every(isDoor(null))).toBe(true);
  expect([90, 120, 200, 0].some(isDoor(null))).toBe(false);
  // Beyond the gate of the Sunvale there are no houses of stone any more.
  expect([100, 300].map(isDoor(800))).toEqual([true, false]);
});

describe('the world holds its breath', () => {
  const at = (held: 0 | 1, dt: number) => {
    const current = new Int32Array(100);
    current[Head.Breath] = held;
    return { frame: { current, previous: current, alpha: 0 }, dt } as unknown as Moment;
  };

  test('bit by bit, and time stands still for wind and smoke', () => {
    const breath = new Breath();
    breath.update(at(0, 0));
    expect(breath.slows(100)).toBe(100);
    breath.update(at(1, 200));
    expect(breath.value).toBeGreaterThan(0);
    expect(breath.value).toBeLessThan(1);
    breath.update(at(1, 2_000));
    expect(breath.slows(100)).toBe(0);
    breath.update(at(0, 5_000));
    expect(breath.value).toBe(0);
  });

  test('at once, if a journey is loaded in the middle of it', () => {
    const breath = new Breath();
    breath.update(at(0, 1_000));
    breath.reset();
    breath.update(at(1, 0));
    expect(breath.value).toBe(1);
  });
});

/** One pixel wider than the picture to each side. */
const EDGE = { ...foes['hushed-0'], w: foes['hushed-0'].w + 2, h: foes['hushed-0'].h + 2 };
const somebody = (kind: FoeKind, act: FoeAct, X: number, Hostile = 1, Hp = 12) => ({
  Kind: FOE_KIND.indexOf(kind),
  Act: FOE_ACT.indexOf(act),
  X,
  Hostile,
  Hp,
});

describe('an arch lets us see what matters', () => {
  // It comes after all the houses.
  const ARCH = Object.keys(street).filter((name) => name.startsWith('front-')).length;
  const nearPillar = (X: number, Speed: number, foes: Parameters<typeof stage>[1]['foes'] = []) => {
    const session = city({ stir: 0, beds: 30 });
    stage(session, { head: { Speed }, foes, fronts: [{ Look: ARCH, X }] });
    screen.show(session);
    screen.run(1_000);
    return screen.find('front', street.archNear)[0]!.alpha;
  };

  test('it stands before the town while we only walk through', () => {
    expect(nearPillar(0, 2_200)).toBe(1);
  });

  test('nobody has to look through stone for the face of the beast', () => {
    for (const x of [230, 280, 330]) expect(nearPillar(x, 2_200), `at ${x}`).toBeLessThan(0.5);
    expect(nearPillar(420, 2_200)).toBe(1);
  });

  test('nor for the back while we look for a place to build', () => {
    screen.view.building.set(true);
    expect(nearPillar(0, 2_200)).toBeLessThan(0.5);
    screen.view.building.set(false);
  });

  test('nor for the town where we stand, nor for anybody who means harm', () => {
    expect(nearPillar(0, 0)).toBeLessThan(0.5);
    expect(nearPillar(0, 2_200, [somebody('hushed', 'walk', -300)])).toBeLessThan(0.5);
    expect(nearPillar(0, 2_200, [somebody('ringer', 'sleep', 300, 0)])).toBe(1);
  });
});

test('awake the Ringer stands before the legs of the beast, and once he is hit he shows how he is', () => {
  const session = city({ stir: 900_000, awake: true, beds: 30 });
  const rings = (act: FoeAct, health: number) => {
    stage(session, { foes: [somebody('ringer', act, 100, act === 'sleep' ? 0 : 1, health)] });
    screen.run(1_500);
    const [behind, front] = ['behind', 'front'].map((layer) => screen.find(layer, foes.ringer));
    return { behind: behind!.length, front: front!.length, bar: front![0]?.parent!.children.at(-1)!.visible };
  };
  stage(session, {});
  screen.show(session);
  expect(rings('sleep', 12)).toMatchObject({ behind: 1, front: 0 });
  // Before the gate he does not sleep.
  expect(rings('listen', 12)).toMatchObject({ behind: 0, front: 1, bar: false });
  expect(rings('wake', 12)).toMatchObject({ behind: 0, front: 1, bar: false });
  expect(rings('hurt', 4)).toMatchObject({ front: 1, bar: true });
  screen.run(20_000);
  expect(rings('ring', 4)).toMatchObject({ front: 1, bar: true });
});

test('the Ringer raises his hand to whoever has passed him in silence, and sleeps on', () => {
  const session = city({ stir: 0, beds: 30 });
  const listeners: Parameters<typeof session.onEvents>[0][] = [];
  session.onEvents = (listener) => (listeners.push(listener), () => {});
  stage(session, { foes: [somebody('ringer', 'sleep', 100, 0)] });
  screen.show(session);
  const pictures = (milliseconds: number) => {
    const seen = new Set<unknown>();
    for (let time = 0; time < milliseconds; time += 100) {
      screen.run(100);
      seen.add(screen.find('behind', foes.ringer)[0]!.texture);
    }
    return seen;
  };
  const asleep = pictures(6_000);
  for (const tell of listeners) tell([{ ev: 'ringer_passed', asleep: true }]);
  const greeting = pictures(2_400);
  expect(greeting.size).toBe(foes.ringer.tags.salute);
  expect([...greeting].filter((picture) => asleep.has(picture))).toEqual([]);
  screen.run(600);
  expect([...pictures(1_000)].every((picture) => asleep.has(picture))).toBe(true);
});

test('from their door on the Hushed have a red edge, as long as they look for us', () => {
  const session = city({ stir: 900_000, awake: true, beds: 30 });
  stage(session, {
    foes: [somebody('hushed', 'rise', 90), somebody('hushed', 'walk', 200), somebody('hushed', 'walk', 300, 0)],
    fronts: [{ Look: 0, X: 90 }],
  });
  screen.show(session);
  screen.run(100);
  expect(['behind', 'front'].map((layer) => screen.find(layer, EDGE).length)).toEqual([1, 1]);
});

test('whoever walks in his sleep holds a candle, and gets the red edge only when he wakes', () => {
  const session = city({ stir: 500_000, beds: 30 });
  /** The one with a candle in his picture needs no other. */
  const CANDLESTICK = { ...foes['hushed-0'], w: 5, h: 9 };
  const shows = (act: FoeAct, hostile: number) => {
    const both = [0, 1].map((Look) => ({ ...somebody('hushed', act, 200 + 60 * Look, hostile, 2), Look }));
    stage(session, { foes: both });
    screen.run(300);
    return { candles: screen.find('front', CANDLESTICK).length, edges: screen.find('front', EDGE).length };
  };
  stage(session, {});
  screen.show(session);
  expect(shows('sleepwalk', 0)).toEqual({ candles: 1, edges: 0 });
  expect(shows('rise', 1)).toEqual({ candles: 0, edges: 2 });
});

describe('no house stands there twice', () => {
  test('those that look the same wear different coats', () => {
    const session = city({ stir: 0, beds: 30 });
    stage(session, { fronts: [-380, 0, 380].map((X) => ({ Look: 1, X })) });
    screen.show(session);
    screen.run(100);
    const houses = screen.find('behind', street['front-1']);
    expect(houses).toHaveLength(3);
    expect(new Set(houses.map(({ texture }) => texture.source)).size).toBe(3);
  });

  test('and every coat is painted with the colors of this land', () => {
    const palettes = JSON.parse(readFileSync(new URL('../fixtures/palettes.json', import.meta.url), 'utf8')) as Record<
      string,
      string[]
    >;
    const colors = new Set(palettes.ruins!.map((color) => Number(color.replace('#', '0x'))));
    const used = [...COATS, INDOORS].flatMap((paint) => [...Object.keys(paint).map(Number), ...Object.values(paint)]);
    expect(used.filter((color) => !colors.has(color)).map((color) => color.toString(16))).toEqual([]);
  });
});

describe('at the gate of the Sunvale the city ends', () => {
  /** The beast stands right in the gate, and one of them still looks for us or is on the way back to bed. */
  const inTheGate = (hostile: number, Outcome = 0) => {
    const session = city({ stir: 900_000, awake: true, beds: 0 });
    const end = session.frame.current[Head.BeastX]! + 590_000;
    const head = { LegEnd: end, GoalX: end, Outcome };
    stage(session, { head, foes: [somebody('hushed', 'walk', -250, hostile, 2)] });
    screen.show(session);
    screen.run(20_000);
    return session;
  };

  test('those who have looked for us stop there and look after us', () => {
    inTheGate(1);
    expect(screen.find('front', foes['hushed-0']).length).toBeGreaterThan(5);
    // Whoever is quiet has nobody at his heels.
    inTheGate(0);
    expect(screen.find('front', foes['hushed-0'])).toHaveLength(1);
  });

  test('and once we have arrived nothing makes the gate a ghost', () => {
    inTheGate(1);
    expect(screen.find('front', sites.gateNear)[0]!.alpha).toBeLessThan(0.5);
    inTheGate(1, 1);
    expect(screen.find('front', sites.gateNear)[0]!.alpha).toBe(1);
  });
});
