import { DAY } from '../../generated/layout';
import { DAY_PART, type SkyHud } from '../../generated/types';
import { t } from '../../i18n';

/** Ticks until the night falls, as long as it has not. */
const untilNight = ({ part, left }: SkyHud): number =>
  DAY.slice(DAY_PART.indexOf(part) + 1, DAY_PART.indexOf('night')).reduce((sum, ticks) => sum + ticks, left);

/** The hour, when it turns, what the dark changes for us, and what nights without sleep do. */
export function hourTip(sky: SkyHud, beast: string): string {
  const { part, left, night, effects, sleepless } = sky;
  const { names, nightIn, dawnIn, lastLight, lastNight, now, sleep } = t.hours;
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
  return [names[part], turns, night > 0 && now(effects), sleepless > 0 && sleep(beast, sleepless)]
    .filter(Boolean)
    .join('\n');
}
