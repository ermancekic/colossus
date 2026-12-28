import type { Command, Hud, MarkHud } from '../../generated/types';
import { HASTE_NEEDS } from '../../generated/layout';
import { t } from '../../i18n';
import type { DuneFacts, Next } from '../../i18n/lands';
import type { IconName } from '../parts/Sprite';
import { isStill } from './danger';

const { span } = t.format;

type Heated = Pick<Hud, 'land' | 'war' | 'beast' | 'route' | 'sky' | 'encounter' | 'alerts' | 'frost'>;

/** We are in the dunes, and nobody has given us anything against the sun. Beyond them the heat only fades. */
export const isHot = ({ land }: Pick<Hud, 'land'>): boolean =>
  land?.gauge === 'heat' && !land.over && (land.out !== null || !!(land.shade ?? land.border));

/** Nobody is here but those who lay in the shade. The light is worse for them than we are. */
export const isDry = ({ war }: Pick<Hud, 'war'>): boolean =>
  !war.coming && war.here.length > 0 && war.here.every(({ kind }) => kind === 'dry');
/** Some of them are up, whoever else is here. */
export const areUp = ({ war }: Pick<Hud, 'war'>): boolean => war.here.some(({ kind }) => kind === 'dry');

/** Nobody lies in the next shade any more, because they stand there and wait for us. */
export const areUpAhead = (hud: Pick<Hud, 'route' | 'war'>): boolean =>
  areUp(hud) &&
  hud.route.marks.find(({ kind, ahead, width }) => kind === 'ribs' && 2 * ahead > width)?.state === 'active';

/** At night and in flying sand nothing turns them to dust. */
export const isDark = ({ land, sky }: Pick<Hud, 'land' | 'sky'>): boolean =>
  land?.light !== 0 || (sky.weather?.kind === 'sandstorm' && sky.weather.begins === 0);

/** The ribs above us. */
const overUs = ({ route }: Pick<Hud, 'route'>): MarkHud | undefined =>
  route.marks.find(({ kind, ahead, width }) => kind === 'ribs' && 2 * Math.abs(ahead) < width);

/** Somebody on this stretch may still lie in the shade, and gets up once it is dark. */
export const comeAtNight = (hud: Pick<Hud, 'land' | 'route'>): boolean =>
  isHot(hud) && hud.route.marks.some(({ kind, sleepers }) => kind === 'ribs' && sleepers !== 0);

/** A rest is worth as much here as anywhere: the sun is off us, and nobody lies beside us or is on the way. */
export const isRestful = (hud: Pick<Hud, 'land' | 'route'>): boolean =>
  !hud.land || !isHot(hud) || (hud.land.trend <= 0 && hud.land.tonight === 0 && !overUs(hud)?.sleepers);

/** What the time beside the number runs to, if anything is worth it. */
export function nextOf(hud: Heated): { what: Next; ticks: number } | null {
  const { land, beast, route } = hud;
  if (!land || !isHot(hud)) return null;
  const { out, cools, light, shade, border } = land;
  // Whatever keeps it down, nothing else counts before that.
  if (beast.motion === 'exhausted') return { what: 'rises', ticks: beast.motion_left };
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
  const places = [(from + to) >> 1, from, to, from - SIGN / 2, to + SIGN / 2];
  return places.reduce((best, at) => (hidden(at, tokens) < hidden(best, tokens) ? at : best));
}

/** Pixels of a sign at this place that tokens hide. */
const hidden = (at: number, tokens: readonly number[]): number =>
  Math.max(0, ...tokens.map((token) => Math.min(at + SIGN, token + HALF_TOKEN) - Math.max(at, token - HALF_TOKEN)));

/** Whether the whole sign can be seen there. */
export const isFree = (at: number, tokens: readonly number[]): boolean => hidden(at, tokens) <= 1;

const NEXT_ICONS: Record<Exclude<Next, 'shade'>, IconName> = {
  rises: 'steady',
  sun: 'day',
  cool: 'rest',
  light: 'morning',
  border: 'fork',
  gate: 'goal',
};
export const iconOf = (what: Next, hud: Pick<Hud, 'land' | 'route' | 'war'>): IconName => {
  if (what !== 'shade') return NEXT_ICONS[what];
  return areUpAhead(hud) ? 'dry' : signOf(hud.land?.shade?.sleepers ?? null);
};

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
    // Whoever lies there would hear it.
    hurries: beast.pace !== 'fast' && !!goal && beast.haste > goal.ticks && (!land?.shade || goal.sleepers === 0),
    rest: goal?.rest ? span(goal.rest) : null,
    slow: beast.pace === 'slow',
    dark: (land?.tonight ?? 0) > 0,
  };
}

export interface Place {
  icon: IconName;
  text: string;
  about: string;
  /** It is a mistake to stay as we are. */
  wrong?: boolean;
  /** What a click on it does. */
  does?: Command;
}

const isRunning = ({ pace, motion }: Hud['beast']): boolean => pace === 'fast' && motion === 'walking';
/** So long before a shade it is time to walk, for whoever would wake somebody there. In ticks. */
const SOON = 160;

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
  if (land.tonight > 0) {
    const text = land.light ? words.night(span(land.light)) : words.lastNight;
    return { icon: 'dry', text, about: words.nightAbout, wrong: tarries(beast) };
  }
  if (isRunning(beast) && land.light === 0 && land.shade?.sleepers && land.shade.ticks < SOON) {
    const does = { do: 'set_pace', pace: 'steady' } as const;
    return { icon: 'dry', text: words.pounds, about: words.poundsAbout, wrong: true, does };
  }
  // One of these says already what to do about it. The other sends us to rest, wherever we are.
  const warned = hud.alerts.some(({ code }) => code === 'heat' || code === 'trapped' || code === 'beast_tired');
  if (land.trend > 0)
    return isStill(beast) && !warned ? { icon: 'heat', text: words.sun, about: words.sunAbout, wrong: true } : null;
  if (land.out === null) return null;
  if ((overUs(hud)?.sleepers ?? 0) > 0) {
    const { under_hooves: under, stomp } = hud.war.blows;
    if (land.stirs !== null)
      return { icon: 'dry', text: words.stirs(span(land.stirs)), about: words.takenAbout, wrong: true };
    // Whoever is too tired to get out again wakes nobody.
    if (under > 0 && stomp === 0 && !hud.alerts.some(({ code }) => code === 'trapped'))
      return { icon: 'stomp', text: words.stomp(under), about: words.takenAbout, does: { do: 'stomp' } };
    return { icon: 'dry', text: words.taken, about: words.takenAbout, wrong: isStill(beast) };
  }
  const worth = land.value >= WARM || beast.stamina < FRESH;
  const does = { do: 'set_pace', pace: 'rest' } as const;
  return worth && !isStill(beast) ? { icon: 'rest', text: words.free, about: words.freeAbout, does } : null;
}

/** What it means to stand here. `null`: the same as everywhere. */
export function restAbout(hud: Heated): string | null {
  const { land } = hud;
  if (!land || !isHot(hud) || areUp(hud)) return null;
  const { place, beside } = t.gauges.heat;
  if (land.tonight > 0) return place.nightAbout;
  if (land.out === null) return land.trend > 0 ? place.sunAbout : null;
  const lies = overUs(hud)?.sleepers ?? 0;
  return lies > 0 ? beside(lies) : place.freeAbout;
}

/** Haste in the dunes, for a beast that is too weak for it. `null`: the same as for any other there. */
export const hasteAbout = (hud: Heated): string | null =>
  isHot(hud) && hud.beast.stamina < HASTE_NEEDS ? t.gauges.heat.sinksIn(t.format.percent(HASTE_NEEDS)) : null;

/** Whoever is up keeps up with a beast that stands or walks slowly, and with no other. */
const tarries = (beast: Hud['beast']): boolean => isStill(beast) || beast.pace === 'slow';

/** With less of a lead nobody stops only to let the light do its work, in ticks. */
const SPARES = 450;

interface Against {
  advice: string;
  /** What the time that is left runs to. */
  until: string;
  left: string | null;
  /** The number of the land above it tells the same time. */
  twice: boolean;
  /** Something is better than to strike them: the light, or our legs. */
  spared: boolean;
  /** We have to walk for that, and do not do it yet. */
  calls: boolean;
}

/** What helps against those who are up. */
export function againstDry(hud: Heated): Against {
  const { land, war, beast } = hud;
  const dark = isDark(hud);
  const shaded = land?.out != null;
  // The night is over at a certain time, the sand once it is behind us. The last night has no end of its own.
  const light = land?.light === 0 ? hud.sky.weather?.ends : land?.light;
  const facts = {
    lies: beast.motion === 'exhausted',
    spent: hud.alerts.some(({ code }) => code === 'trapped'),
    feeds: beast.helps.includes('feed'),
    still: tarries(beast),
    dark,
    light: light ? span(light) : null,
    shaded,
    aboard: war.aboard + war.climbing > 0,
    armed: war.arms,
    chased: hud.frost.lead < SPARES,
    // Out in the sun whoever is behind us is no matter.
    runs: isRunning(beast) && (war.climbing > 0 || areUpAhead(hud) || ((dark || shaded) && war.on_ground > 0)),
  };
  const { lies, spent, still, aboard, runs, chased } = facts;
  // Out in the sun nobody comes near us, and whoever is up here already is done for.
  const sunny = !dark && !shaded;
  // Whoever is up here already does not mind whether we walk in the dark.
  const walk = !lies && (dark || sunny ? !aboard : true) && (dark || !spent);
  return {
    advice: t.war.thirst(facts),
    until: dark ? t.war.lightIn : t.war.outIn,
    left: walk && !sunny ? (dark ? facts.light : span(land!.out!)) : null,
    twice: land?.light !== 0,
    spared: walk || sunny || runs,
    calls: runs || (still && (walk || (sunny && aboard && chased && !lies))),
  };
}
