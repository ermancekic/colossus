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
