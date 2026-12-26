import { describe, expect, test } from 'vitest';
import { DAY, Head, HEAD_STRIDE } from '../../web/src/generated/layout';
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

describe('weather', () => {
  const RAIN = { Weather: 1, WeatherPower: 400, WeatherFrom: 900_000, WeatherTo: 2_100_000, Wind: -200, Gust: -1 };
  const LEAVING = { ...RAIN, WeatherFrom: -1_190_000, WeatherTo: 10_000 };
  const camera = { left: -384, right: 576 } as Camera;
  const seen = (previous: Slots, current: Slots) => {
    const weather = new WeatherView();
    weather.update({ ...between(previous, current), clock: 0, dt: 0, beastX: 0 }, camera);
    return weather;
  };
  /** Goes on for so many seconds, ten pictures each, with whatever the game says then. */
  const goOn = (weather: WeatherView, from: number, seconds: number, slots: (tick: number) => Slots, calm = false) => {
    for (let tick = 10 * from; tick < 10 * (from + seconds); tick++) {
      const moment = { ...between(slots(tick), slots(tick)), clock: 100 * (tick + 1), dt: 100, beastX: 0 };
      weather.update(moment, camera, calm);
    }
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

  test('goes away behind us when the game has long forgotten it, and leaves a wet land that dries', () => {
    const weather = seen(LEAVING, LEAVING);
    expect([weather.at(-300), weather.at(100)]).toEqual([1, 0]);
    goOn(weather, 0, 10, () => ({ Gust: -1 }));
    expect(weather.kind).toBeNull();
    expect(weather).toMatchObject({ showing: 'rain', shown: 1 });
    expect(weather.road.to).toBeCloseTo(-70, 0);
    expect(weather.wet.amount).toBeGreaterThan(0.7);
    goOn(weather, 10, 120, () => ({ Gust: -1 }));
    expect(weather).toMatchObject({ showing: null, shown: 0, wet: { amount: 0 } });
  });

  test('gives way before another one comes', () => {
    const weather = seen(LEAVING, LEAVING);
    const FOG = { ...RAIN, Weather: 3, WeatherPower: 0, WeatherFrom: 1_700_000, WeatherTo: 2_900_000 };
    goOn(weather, 0, 1, () => FOG);
    expect(weather.showing).toBe('rain');
    goOn(weather, 1, 6, () => FOG);
    expect(weather).toMatchObject({ showing: 'fog', shown: 1 });
    expect(weather.sky.from).toBeGreaterThan(500);
  });

  const storm = (Gust: number) => ({
    ...RAIN,
    Weather: 2,
    WeatherFrom: -600_000,
    WeatherTo: 600_000,
    Wind: -1_000,
    Gust,
  });
  const gusty = (tick: number) => storm(90 - ((tick + 40) % 90));

  test('tears at every cloth three seconds before a gust, and the gust itself comes down the road', () => {
    const weather = seen(storm(50), storm(50));
    const calmer = Math.abs(weather.blows(0));
    expect(weather.taut).toBeLessThan(0.5);
    goOn(weather, 0, 2.4, gusty);
    expect(weather.gust).toBe(27);
    expect(weather.taut).toBeGreaterThan(0.9);
    expect(weather.blows(0)).toBeCloseTo(-calmer);
    expect(weather.blows(700)).toBeLessThan(-0.9);
    goOn(weather, 2.4, 2.8, gusty);
    expect(weather.gust).toBe(89);
    expect(weather.blows(0)).toBeLessThan(-0.9);
  });

  test('is a steady wind without lightning for whoever wants less motion', () => {
    const weather = seen(storm(50), storm(50));
    let lights = 0;
    for (let second = 0; second < 60; second++) {
      goOn(weather, second, 1, gusty, true);
      expect(weather.blows(300)).toBeCloseTo(weather.blows(0));
      lights += weather.bolt.light;
    }
    expect(lights).toBe(0);
  });
});
