import type { Hud, MarkHud } from '../../generated/types';
import { t } from '../../i18n';
import type { DuneFacts, Next } from '../../i18n/lands';
import type { IconName } from '../parts/Sprite';
import { isStill } from './danger';

const { span } = t.format;

type Heated = Pick<Hud, 'land' | 'war' | 'beast' | 'route' | 'sky' | 'encounter' | 'alerts'>;

/** We are in the dunes, and nobody has given us anything against the sun. Beyond them the heat only fades. */
export const isHot = ({ land }: Pick<Hud, 'land'>): boolean =>
  land?.gauge === 'heat' && !land.over && (land.out !== null || !!(land.shade ?? land.border));

/** Nobody is here but those who lay in the shade. The light is worse for them than we are. */
export const isDry = ({ war }: Pick<Hud, 'war'>): boolean =>
  !war.coming && war.here.length > 0 && war.here.every(({ kind }) => kind === 'dry');
/** Some of them are up, whoever else is here. */
export const areUp = ({ war }: Pick<Hud, 'war'>): boolean => war.here.some(({ kind }) => kind === 'dry');

/** At night and in flying sand nothing turns them to dust. */
export const isDark = ({ land, sky }: Pick<Hud, 'land' | 'sky'>): boolean =>
  land?.light !== 0 || (sky.weather?.kind === 'sandstorm' && sky.weather.begins === 0);

/** The ribs above us. */
const overUs = ({ route }: Pick<Hud, 'route'>): MarkHud | undefined =>
  route.marks.find(({ kind, ahead, width }) => kind === 'ribs' && 2 * Math.abs(ahead) < width);

/** What the time beside the number runs to, if anything is worth it. */
export function nextOf(hud: Heated): { what: Next; ticks: number } | null {
  const { land, beast, route } = hud;
  if (!land || !isHot(hud)) return null;
  const { awake, ticks, out, cools, light, shade, border } = land;
  if (awake) return ticks === null ? null : { what: 'rises', ticks };
  // In the dark nobody asks for shade.
  if (light !== 0) return light === null ? null : { what: 'light', ticks: light };
  if (out !== null) {
    if (areUp(hud) || !isStill(beast)) return { what: 'sun', ticks: out };
    return cools === null ? null : { what: 'cool', ticks: cools };
  }
  if (shade) return { what: 'shade', ticks: shade.ticks };
  return border && { what: route.leg + 1 < route.legs ? 'border' : 'gate', ticks: border.ticks };
}

/** Who lies in a shade, as a sign: a face, a sleeping beast where nobody does, or a question mark. Their shapes differ, not only their colors. */
export const signOf = (sleepers: number | null): IconName =>
  sleepers === null ? 'unknown' : sleepers > 0 ? 'dry' : 'rest';

const SIGN = 16;
const HALF_TOKEN = 11;

/**
 * Where on a strip of the cloth a sign is hidden the least: in its middle if no
 * token lies there, otherwise at one of its ends, from which it may stick out.
 * `tokens`: their middles.
 */
export function signAt(from: number, wide: number, tokens: readonly number[]): number {
  const to = from + wide - SIGN;
  const hidden = (at: number) =>
    Math.max(0, ...tokens.map((token) => Math.min(at + SIGN, token + HALF_TOKEN) - Math.max(at, token - HALF_TOKEN)));
  const places = [(from + to) >> 1, from, to, from - SIGN / 2, to + SIGN / 2];
  return places.reduce((best, at) => (hidden(at) < hidden(best) ? at : best));
}

const NEXT_ICONS: Record<Exclude<Next, 'shade'>, IconName> = {
  rises: 'steady',
  sun: 'day',
  cool: 'rest',
  light: 'morning',
  border: 'fork',
  gate: 'goal',
};
export const iconOf = (what: Next, { shade }: Pick<NonNullable<Hud['land']>, 'shade'>): IconName =>
  what === 'shade' ? signOf(shade?.sleepers ?? null) : NEXT_ICONS[what];

/** What the advice against the heat depends on. */
export function factsOf(hud: Heated): DuneFacts {
  const { land, beast } = hud;
  const goal = land?.shade ?? land?.border;
  return {
    shade: land?.out != null ? (overUs(hud)?.sleepers ?? 0) : null,
    cools: (land?.trend ?? 0) < 0,
    still: isStill(beast),
    next: land?.shade ? span(land.shade.ticks) : null,
    border: land?.border ? span(land.border.ticks) : null,
    hurries: beast.pace !== 'fast' && !!goal && beast.haste > goal.ticks,
  };
}

export interface Place {
  icon: IconName;
  text: string;
  about: string;
  /** It is a mistake to stay as we are. */
  wrong?: boolean;
}

/** Cooler than this, and with more strength than that, nobody needs a rest. Permille. */
const WARM = 300;
const FRESH = 500;

/**
 * What the place we are at is good for now. Only what the beast does or could do
 * about it is worth a line. The worry about the heat says more, and there is
 * never one line beside the other.
 */
export function placeOf(hud: Heated): Place | null {
  const { land, beast, encounter } = hud;
  if (!land || !isHot(hud) || land.awake || areUp(hud) || encounter?.state === 'busy') return null;
  const words = t.gauges.heat.place;
  const waits = hud.route.marks.some(
    ({ kind, state, sleepers }) => kind === 'ribs' && state !== 'over' && sleepers !== 0,
  );
  if (land.light !== 0)
    return land.light !== null && waits
      ? { icon: 'dry', text: words.night(span(land.light)), about: words.nightAbout, wrong: isStill(beast) }
      : null;
  const warned = hud.alerts.some(({ code }) => code === 'heat');
  if (land.trend > 0)
    return isStill(beast) && !warned ? { icon: 'heat', text: words.sun, about: words.sunAbout, wrong: true } : null;
  if (land.out === null) return null;
  if ((overUs(hud)?.sleepers ?? 0) > 0)
    return { icon: 'dry', text: words.taken, about: words.takenAbout, wrong: isStill(beast) };
  const worth = land.value >= WARM || beast.stamina < FRESH;
  return worth && !isStill(beast) ? { icon: 'rest', text: words.free, about: words.freeAbout } : null;
}

/** What it means to stand here. `null`: the same as everywhere. */
export function restAbout(hud: Heated): string | null {
  const { land } = hud;
  if (!land || !isHot(hud) || areUp(hud)) return null;
  const { place, beside } = t.gauges.heat;
  if (land.light !== 0) return place.nightAbout;
  if (land.out === null) return land.trend > 0 ? place.sunAbout : null;
  const lies = overUs(hud)?.sleepers ?? 0;
  return lies > 0 ? beside(lies) : place.freeAbout;
}

/** What helps against those who are up. */
export function againstDry(hud: Heated): { advice: string; until: string; left: string | null; walk: boolean } {
  const { land, war, beast } = hud;
  const dark = isDark(hud);
  const shaded = land?.out != null;
  // The night is over at a certain time, the sand once it is behind us. The last night has no end of its own.
  const light = land?.light === 0 ? hud.sky.weather?.ends : land?.light;
  const facts = {
    lies: beast.motion === 'exhausted',
    spent: hud.alerts.some(({ code }) => code === 'trapped'),
    feeds: beast.helps.includes('feed'),
    still: isStill(beast),
    dark,
    light: light ? span(light) : null,
    shaded,
    aboard: war.aboard + war.climbing > 0,
    armed: war.arms,
    // Whoever lay ahead of us comes towards us.
    ahead: war.blows.before_horns > 0,
    under: war.blows.under_hooves > 0,
  };
  // Whoever is up here already does not mind whether we walk in the dark.
  const walk = !facts.lies && (dark ? !facts.aboard && !facts.ahead && !facts.under : shaded && !facts.spent);
  return {
    advice: t.war.thirst(facts),
    until: dark ? t.war.lightIn : t.war.outIn,
    left: walk ? (dark ? facts.light : span(land!.out!)) : null,
    walk,
  };
}
