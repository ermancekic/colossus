import { DAY } from '../../generated/layout';
import { DAY_PART, type Hud, type SkyHud } from '../../generated/types';
import { t } from '../../i18n';
import { isStill } from './danger';
import { woodOf } from './wood';

/** Ticks until the night falls, as long as it has not. */
const untilNight = ({ part, left }: SkyHud): number =>
  DAY.slice(DAY_PART.indexOf(part) + 1, DAY_PART.indexOf('night')).reduce((sum, ticks) => sum + ticks, left);

/** The hour, when it turns, what the dark changes for us, and what nights without sleep do. */
export function hourTip(sky: SkyHud, beast: string): string {
  const { part, left, night, effects, sleepless } = sky;
  const { names, nightIn, dawnIn, lastLight, lastNight, now, slept } = t.hours;
  const { span } = t.format;
  const dark = part === 'evening' || part === 'night';
  const turns =
    left === 0
      ? dark
        ? lastNight
        : lastLight
      : part === 'night'
        ? dawnIn(span(left))
        : nightIn(span(untilNight(sky)));
  return [names[part], turns, night > 0 && now(effects), sleepless > 0 && slept(beast, sleepless)]
    .filter(Boolean)
    .join('\n');
}

/** Whoever walks on is told so long before it is too late to sleep tonight, in ticks. */
const LAST_CALL = 300;
/** So long it takes at most until the beast stands. */
const STOPS = 40;

/** How the beast gets its sleep tonight, as long as it needs any or still lies there. */
export function sleepLine(hud: Pick<Hud, 'sky' | 'beast' | 'land'>): string | null {
  const {
    sky: { part, left, sleeps },
    beast,
  } = hud;
  // The last night is as long as our way through it, and nobody sleeps in that.
  if (part !== 'night' || left === 0 || woodOf(hud)?.edge) return null;
  const { lies, slept, last } = t.hours.sleep;
  const { span } = t.format;
  if (sleeps === 0) return beast.pace === 'rest' ? slept(beast.name) : null;
  if (isStill(beast)) return sleeps < left ? lies(beast.name, span(sleeps)) : null;
  // Whoever lies down while the Dry are about has visitors.
  if (hud.land?.tonight) return null;
  const waits = left - sleeps - STOPS;
  return waits > 0 && waits <= LAST_CALL ? last(span(waits)) : null;
}
