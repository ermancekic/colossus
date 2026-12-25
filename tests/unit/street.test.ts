/** The Fallen City in the picture: its houses, its noise and the silence in it. */
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { FrontSlot, FRONTSLOT_STRIDE, Head } from '../../web/src/generated/layout';
import type { Moment } from '../../web/src/world/scene';
import { Breath } from '../../web/src/world/light/breath';
import { Noises } from '../../web/src/world/life/noises';
import { atDoor } from '../../web/src/world/life/street';
import { edited, inTheRuins, read, type Ruins, type State } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';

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
  // Three of them come out one behind the other.
  expect([100, 105, 110, 300].every((x) => atDoor(frame, x))).toBe(true);
  expect([90, 120, 200, 0].some((x) => atDoor(frame, x))).toBe(false);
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
