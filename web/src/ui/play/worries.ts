import type { Alert, Hud, WeatherHud } from '../../generated/types';

/** The weather is no warning of the simulation, which only describes it. But it wants something from us like all the others. */
export interface WeatherWorry {
  readonly code: 'weather';
  readonly level: number;
}
export type Worry = Alert | WeatherWorry;

/** From here on there is something to do about the weather, in ticks. */
const NEAR = 300;
export const isNear = ({ begins }: WeatherHud): boolean => begins <= NEAR;
/** So long before a gust the flags stand straight, in ticks. */
const STRAIGHT = 30;

/** Something of ours stands on decks, or somebody hangs on a rope or soon will: a gust can get hold of that. */
export const isExposed = ({ load, people }: Pick<Hud, 'load' | 'people'>): boolean =>
  load.sway > 0 || people.on_ground > 0;

/** A storm is or will soon be over us, and can do some harm. */
export const isStormy = (hud: Hud): boolean => {
  const { weather } = hud.sky;
  return weather?.kind === 'storm' && isNear(weather) && isExposed(hud);
};

/** Nobody holds on yet, although a storm gets hold of us. */
export const isLoose = (hud: Hud): boolean => isStormy(hud) && !hud.beast.bracing;

/**
 * A gust is about to tear at the town while everything is loose. Whoever is on the
 * ground may be on a rope or not: for them alone nobody is made to stop working.
 */
export const isGustNear = (hud: Hud): boolean =>
  isLoose(hud) && hud.load.sway > 0 && (hud.sky.weather?.gust ?? Infinity) <= STRAIGHT;

export const weatherWorry = (hud: Hud): WeatherWorry[] =>
  hud.sky.weather ? [{ code: 'weather', level: isGustNear(hud) ? 3 : isStormy(hud) ? 2 : 1 }] : [];

/**
 * The Frost is never pushed out of the list: whoever does not see it rests, and
 * freezes. Nor is somebody in the water, who has less than a minute. A storm keeps
 * its place while its gusts come and go, and any other weather comes before what
 * has been the matter all along.
 */
export const weightOf = ({ code, level }: Worry): number => {
  if (code === 'frost_near') return 5;
  if (code === 'swims') return 4;
  if (code === 'weather') return level > 1 ? 2.5 : 1.5;
  return level;
};

export const byWeight = (a: Worry, b: Worry): number => weightOf(b) - weightOf(a);
