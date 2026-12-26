import { describe, expect, test } from 'vitest';
import { DAY, Head, HEAD_STRIDE } from '../../web/src/generated/layout';
import { dusk, setDusk, tints } from '../../web/src/world/land/dusk';
import { Hours } from '../../web/src/world/light/hours';
import { WeatherView } from '../../web/src/world/light/weather';
import type { Camera } from '../../web/src/world/camera';
import { Tide } from '../../web/src/world/red/tide';
import type { Moment } from '../../web/src/world/scene';

type Slots = Partial<Record<keyof typeof Head, number>>;
const head = (slots: Slots) => {
  const frame = new Int32Array(HEAD_STRIDE);
  for (const [name, value] of Object.entries(slots)) frame[Head[name as keyof typeof Head]] = value;
  return frame;
};
/** In the middle between two ticks. */
const between = (previous: Slots, current: Slots): Moment =>
  ({ frame: { previous: head(previous), current: head(current), alpha: 0.5 } }) as unknown as Moment;

describe('the hour of the day', () => {
  const at = (Night: number, reign: number) => {
    const hours = new Hours();
    const DayTime = DAY[0] + DAY[1] + DAY[2];
    hours.update(between({ DayTime: DayTime - 1, Night }, { DayTime, Night }), Object.assign(new Tide(), { reign }));
    return hours;
  };

  test('is that of the latest tick, so that the sun never runs back', () => {
    expect(at(1_000, 0)).toMatchObject({ time: 2_400, night: 1, dark: 1 });
  });

  test('is no night of its own under the Red Colossus, but lamps burn in either', () => {
    expect(at(1_000, 1)).toMatchObject({ night: 0, dark: 1 });
    expect(at(0, 1)).toMatchObject({ night: 0, dark: 1 });
    expect(at(600, 0.5)).toMatchObject({ night: 0.3, dark: 0.6 });
  });
});

describe('the light of the day', () => {
  const [MORNING, NOON, EVENING, NIGHT] = DAY;
  const dawn = MORNING + NOON + EVENING + NIGHT;
  /** What the simulation says of the darkness at this time. */
  const darkness = (time: number) =>
    1_000 * Math.min(1, Math.max(0, Math.min((time - dawn + NIGHT + 200) / 200, (dawn - time) / 200)));
  const at = (DayTime: number, valley = 0, reign = 0) => {
    const hours = new Hours();
    const slots = { DayTime, Night: darkness(DayTime) };
    hours.update(between(slots, slots), Object.assign(new Tide(), { reign }), valley);
    return hours;
  };

  test('is the same from morning to evening', () => {
    for (let time = MORNING; time <= MORNING + NOON; time++) {
      expect(at(time)).toMatchObject({ night: 0, dark: 0, red: 0 });
    }
    setDusk(new Tide(), at(MORNING + 500));
    expect(dusk.uniforms.uDusk[3]).toBe(0);
    expect(new Set(Object.values(tints))).toEqual(new Set([0xffffff]));
  });

  test('is red when the sun rises and when it sets, and never jumps', () => {
    let before = at(dawn - 1);
    for (let time = 0; time < dawn; time++) {
      const now = at(time);
      expect(Math.abs(now.red - before.red), `red at ${time}`).toBeLessThan(0.03);
      expect(Math.abs(now.night - before.night), `night at ${time}`).toBeLessThan(0.03);
      before = now;
    }
    expect(at(0)).toMatchObject({ rises: true });
    expect(at(0).red).toBeGreaterThan(0.9);
    expect(at(MORNING + NOON + 130)).toMatchObject({ red: 1, rises: false });
    expect(at(MORNING + NOON + EVENING + NIGHT / 2)).toMatchObject({ red: 0, night: 1 });
  });

  test('comes from the Sunvale once it lies open, at whatever hour', () => {
    expect(at(MORNING + NOON + EVENING + 100, 1)).toMatchObject({ night: 0, dark: 0, red: 0 });
    expect(at(0, 0, 1)).toMatchObject({ red: 0, dark: 1 });
  });
});

describe('weather', () => {
  const RAIN = { Weather: 1, WeatherPower: 400, WeatherFrom: 900_000, WeatherTo: 2_100_000, Wind: -200, Gust: -1 };
  const seen = (previous: Slots, current: Slots) => {
    const weather = new WeatherView();
    weather.update(between(previous, current), {} as Camera);
    return weather;
  };

  test('moves smoothly from tick to tick', () => {
    const later = { ...RAIN, WeatherPower: 500, WeatherFrom: 899_000, WeatherTo: 2_099_000 };
    const now = { kind: 'rain', power: 0.45, from: 899.5, to: 2_099.5, wind: -0.2, gust: null };
    expect(seen(RAIN, later)).toMatchObject(now);
  });

  test('does not come flying from the beginning of the road when it is first seen', () => {
    expect(seen({ Gust: -1 }, RAIN)).toMatchObject({ kind: 'rain', from: 900, to: 2_100 });
  });

  test('is none under a clear sky', () => {
    expect(seen(RAIN, { Gust: -1 })).toMatchObject({ kind: null, power: 0, gust: null });
    expect(seen(RAIN, { ...RAIN, Weather: 2, Gust: 30 })).toMatchObject({ kind: 'storm', gust: 30 });
  });
});
