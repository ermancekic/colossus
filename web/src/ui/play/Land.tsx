import type { AlertCode, Gauge, Hud } from '../../generated/types';
import { t, type Gait } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';

/** The worry that begins shortly before the number is too much. It gives it its color. */
const WARNS: Record<Gauge, AlertCode> = { stir: 'stirring' };

const gaitOf = ({ pace, motion, bracing }: Hud['beast']): Gait =>
  motion === 'walking' && pace !== 'rest' ? pace : bracing ? 'still' : 'rest';

/**
 * The one number of the land we are in, always in the middle below the belt.
 * Once it was too much it tells how long that still lasts. `narrow`: no room for more than one of them.
 */
export function LandNumber({ narrow }: { narrow: boolean }) {
  const now = useHud(
    ({ land, alerts, beast }) =>
      land && {
        gauge: land.gauge,
        awake: land.awake,
        over: land.over,
        percent: t.format.percent(land.value),
        trend: Math.sign(land.trend),
        left: land.ticks === null ? null : t.format.span(land.ticks),
        level: alerts.find(({ code }) => code === WARNS[land.gauge])?.level ?? 0,
        reasons: t.reasonsOfLand(land, gaitOf(beast)),
      },
  );
  if (!now) return null;
  const { gauge, awake, over, percent, trend, left, level, reasons } = now;
  const words = t.gauges[gauge];
  if (over)
    return (
      <span className="land" data-tip={`${words.over.text}\n${words.over.about}`}>
        <Icon name={gauge} />
        {narrow ? words.over.short : words.over.text}
      </span>
    );
  /** It was too much, and it gets better: so long it still lasts. */
  const ends = awake && left;
  const outlook = awake
    ? left === null
      ? words.lasts
      : `${words.ends} ${left}.`
    : left !== null && trend > 0
      ? words.soon(left)
      : words.limit;
  return (
    <span
      className={`land level-${level}`}
      role="meter"
      aria-label={words.name}
      aria-valuenow={parseInt(percent)}
      aria-valuetext={percent}
      data-tip={[`${words.name}: ${percent}`, ...reasons, outlook].join('\n')}
    >
      <Icon name={gauge} />
      {!(narrow && ends) && <strong>{percent}</strong>}
      {trend !== 0 && !(narrow && ends) && <i className={trend > 0 ? 'turn up' : 'turn down'}>{'\u2192'}</i>}
      {ends && <strong>{ends}</strong>}
    </span>
  );
}
