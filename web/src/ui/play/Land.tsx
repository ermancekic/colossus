import type { AlertCode, Gauge, Hud } from '../../generated/types';
import { t, type Gait } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';

/** The worry that begins shortly before the number is too much. It gives it its color. */
export const WARNS: Record<Gauge, AlertCode> = { stir: 'stirring', heat: 'heat' };

const gaitOf = ({ pace, motion, bracing }: Hud['beast']): Gait =>
  motion === 'walking' && pace !== 'rest' ? pace : bracing ? 'still' : 'rest';

/**
 * The one number of the land we are in, always in the middle below the belt. The tip tells where it leads.
 * `narrow`: no room for all the words.
 */
export function LandNumber({ narrow }: { narrow: boolean }) {
  const now = useHud(({ land, alerts, beast }) => {
    if (!land) return null;
    const { ringer, lull, shade, out } = land;
    const watched = ringer?.state === 'idle' && ringer.ahead > 0 ? ringer.limit : null;
    return {
      gauge: land.gauge,
      awake: land.awake,
      over: land.over,
      percent: t.format.percent(land.value),
      trend: Math.sign(land.trend),
      left: land.ticks === null ? null : t.format.span(land.ticks),
      lull,
      watched: watched === null ? null : t.format.percent(watched),
      // Whoever stands ahead hears us before the others do.
      level: Math.max(
        alerts.find(({ code }) => code === WARNS[land.gauge])?.level ?? 0,
        watched !== null && land.value >= watched ? 2 : 0,
      ),
      reasons: t.reasonsOfLand(land, gaitOf(beast)),
      shade: shade && {
        time: t.format.span(shade.ticks),
        heat: t.format.percent(shade.value),
        sleepers: shade.sleepers,
      },
      out: out === null ? null : t.format.span(out),
    };
  });
  if (!now) return null;
  const { gauge, awake, over, percent, trend, left, lull, watched, level, reasons, shade, out } = now;
  const words = t.gauges[gauge];
  if (over)
    return (
      <span className="land" data-tip={`${words.over.text}\n${words.over.about}`}>
        <Icon name={gauge} />
        {narrow ? words.over.short : words.over.text}
      </span>
    );
  const outlook = awake
    ? left === null
      ? words.lasts
      : `${words.ends} ${left}.`
    : lull
      ? t.gauges.stir.lulls[lull]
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
      data-tip={[
        `${words.name}: ${percent}`,
        ...reasons,
        watched && t.gauges.stir.watched(watched),
        out && t.gauges.heat.out(out),
        shade && `${t.gauges.heat.shade(shade.time, shade.heat)} ${t.gauges.heat.sleepers(shade.sleepers)}`,
        outlook,
      ]
        .filter(Boolean)
        .join('\n')}
    >
      <Icon name={gauge} />
      <strong>{percent}</strong>
      {trend !== 0 && <i className={trend > 0 ? 'turn up' : 'turn down'}>{'\u2192'}</i>}
    </span>
  );
}
