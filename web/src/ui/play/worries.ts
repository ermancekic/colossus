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

/** Something of ours stands so high that a storm can get hold of it, and the storm is close. */
const isTorn = ({ sky: { weather }, load }: Pick<Hud, 'sky' | 'load'>): boolean =>
  weather?.kind === 'storm' && load.sway > 0 && weather.begins <= NEAR;

/** A gust is about to come, and nobody holds on yet. */
export const isGustNear = (hud: Pick<Hud, 'sky' | 'load' | 'beast'>): boolean =>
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
