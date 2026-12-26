import type { Alert, Hud } from '../../generated/types';

/** The weather is no warning of the simulation, which only describes it. But it wants something from us like all the others. */
export interface WeatherWorry {
  readonly code: 'weather';
  readonly level: number;
}
export type Worry = Alert | WeatherWorry;

/** From here on there is something to do about a storm, in ticks. */
const NEAR = 300;
/** So long before a gust the flags stand straight, in ticks. */
const STRAIGHT = 30;

/** Something of ours stands on decks, or somebody hangs on a rope or soon will: a gust can get hold of that. */
export const isExposed = ({ load, people }: Pick<Hud, 'load' | 'people'>): boolean =>
  load.sway > 0 || people.on_ground > 0;

const isTorn = (hud: Hud): boolean => {
  const { weather } = hud.sky;
  return weather?.kind === 'storm' && weather.begins <= NEAR && isExposed(hud);
};

/** A gust is about to come, and nobody holds on yet. */
export const isGustNear = (hud: Hud): boolean =>
  isTorn(hud) && (hud.sky.weather?.gust ?? Infinity) <= STRAIGHT && !hud.beast.bracing;

export const weatherWorry = (hud: Hud): WeatherWorry[] =>
  hud.sky.weather ? [{ code: 'weather', level: isGustNear(hud) ? 3 : isTorn(hud) ? 2 : 1 }] : [];

/**
 * The Frost is never pushed out of the list: whoever does not see it rests, and
 * freezes. A storm keeps its place while its gusts come and go.
 */
const weightOf = ({ code, level }: Worry) =>
  code === 'frost_near' ? 4 : code === 'weather' && level > 1 ? 2.5 : level;

export const byWeight = (a: Worry, b: Worry): number => weightOf(b) - weightOf(a);
