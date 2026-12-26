import { Container } from 'pixi.js';
import { Head } from '../../generated/layout';
import { WEATHER, type Weather } from '../../generated/types';
import type { Camera } from '../camera';
import { lerp } from '../math';
import type { Moment } from '../scene';

/** The weather on the road, from the moment it can be seen ahead of us until it has passed. */
export class WeatherView {
  /** What falls and flies before the beast and its town, below the darkness. */
  readonly view = new Container({ label: 'weather' });
  /** `null` under a clear sky. */
  kind: Weather | null = null;
  /** How strongly it is felt at the beast, 0..1. */
  power = 0;
  /** World positions of its edges in units. */
  from = 0;
  to = 0;
  /** -1..1, negative against the way we walk. */
  wind = 0;
  /** Ticks until the next gust, `null` if none comes. */
  gust: number | null = null;

  /** Another journey is shown, which may already be in the middle of it. */
  reset(): void {}

  fit(_camera: Camera): void {}

  update({ frame: { previous, current, alpha } }: Moment, _camera: Camera): void {
    const kind = current[Head.Weather]!;
    this.kind = WEATHER[kind - 1] ?? null;
    const gust = current[Head.Gust]!;
    this.gust = gust < 0 ? null : gust;
    // What has only just come into sight has not been anywhere before.
    const before = previous[Head.Weather] === kind ? previous : current;
    const now = (slot: number) => lerp(before[slot]!, current[slot]!, alpha) / 1000;
    this.power = now(Head.WeatherPower);
    this.wind = now(Head.Wind);
    this.from = now(Head.WeatherFrom);
    this.to = now(Head.WeatherTo);
  }
}
