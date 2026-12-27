import type { AlertCode, Gauge, Hud } from '../../generated/types';
import { t, type Gait } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';
import { isStill } from './danger';
import { areUp, areUpAhead, factsOf, iconOf, isHot, nextOf } from './dunes';

/** The worry that begins shortly before the number is too much. It gives it its color. */
export const WARNS: Record<Gauge, AlertCode> = { stir: 'stirring', heat: 'heat' };

const { percent, span } = t.format;

const gaitOf = ({ pace, motion, bracing }: Hud['beast']): Gait =>
  motion === 'walking' && pace !== 'rest' ? pace : bracing ? 'still' : 'rest';

/** Whoever stands ahead hears us before the others do, from so much noise on. */
const listens = ({ ringer }: NonNullable<Hud['land']>): number | null =>
  ringer?.state === 'idle' && ringer.ahead > 0 ? ringer.limit : null;

/** What the tip of each number says besides its reasons and where it leads: who hears us first, or what the heat does and how far it is to the next shade. */
const DETAILS: Record<Gauge, (land: NonNullable<Hud['land']>, hud: Hud) => (string | false | null)[]> = {
  stir: (land) => {
    const limit = listens(land);
    return [limit !== null && t.gauges.stir.watched(percent(limit))];
  },
  heat: (land, hud) => {
    const { value, shade, border, out, cools, light } = land;
    const words = t.gauges.heat;
    if (!isHot(hud)) return [];
    const beside = factsOf(hud).shade;
    const place = [
      words.does(value),
      beside !== null && !areUp(hud) && words.beside(beside),
      out !== null && (cools === null ? words.out(span(out)) : words.cool(span(cools))),
    ];
    if (light) return [...place, words.light(span(light))];
    return [
      ...place,
      shade &&
        `${words.shade(span(shade.ticks), percent(shade.value), isStill(hud.beast))} ${areUpAhead(hud) ? words.up : words.sleepers(shade.sleepers)}`,
      border && words.border(span(border.ticks), percent(border.value), hud.route.leg + 1 >= hud.route.legs),
    ];
  },
};

/** Where it leads if everybody goes on like this. */
function outlookOf({ gauge, awake, ticks, trend, lull, limit }: NonNullable<Hud['land']>): string {
  const words = t.gauges[gauge];
  if (awake) {
    if (gauge === 'heat') return t.gauges.heat.remedyLying(percent(limit));
    return ticks === null ? words.lasts : `${words.ends} ${span(ticks)}.`;
  }
  if (lull) return t.gauges.stir.lulls[lull];
  return ticks !== null && trend > 0 ? words.soon(span(ticks)) : words.limit;
}

/**
 * The one number of the land we are in, always in the middle below the belt, and
 * beside it what comes next, where that matters. The tip tells where it leads.
 * `narrow`: no room for all the words.
 */
export function LandNumber({ narrow }: { narrow: boolean }) {
  const now = useHud((hud) => {
    const { land, alerts, beast } = hud;
    if (!land) return null;
    const { gauge, value, trend, over } = land;
    const limit = listens(land);
    const next = nextOf(hud);
    return {
      gauge,
      over,
      percent: percent(value),
      trend: Math.sign(trend),
      level: Math.max(
        alerts.find(({ code }) => code === WARNS[gauge])?.level ?? 0,
        limit !== null && value >= limit ? 2 : 0,
      ),
      next: next && { icon: iconOf(next.what, hud), what: next.what, time: span(next.ticks) },
      tip: [
        `${t.gauges[gauge].name}: ${percent(value)}`,
        ...t.reasonsOfLand(land, gaitOf(beast)),
        ...DETAILS[gauge](land, hud),
        (gauge === 'stir' || isHot(hud)) && outlookOf(land),
      ]
        .filter(Boolean)
        .join('\n'),
    };
  });
  if (!now) return null;
  const { gauge, over, trend, level, next, tip } = now;
  const words = t.gauges[gauge];
  if (over)
    return (
      <span className="land" data-tip={`${words.over.text}\n${words.over.about}`}>
        <Icon name={gauge} />
        {narrow ? words.over.short : words.over.text}
      </span>
    );
  return (
    <span
      className={`land level-${level}`}
      role="meter"
      aria-label={words.name}
      aria-valuenow={parseInt(now.percent)}
      aria-valuetext={now.percent}
      data-tip={tip}
    >
      <Icon name={gauge} />
      <strong>{now.percent}</strong>
      {trend !== 0 && <i className={trend > 0 ? 'turn up' : 'turn down'}>{'\u2192'}</i>}
      {next && (
        <span className="next">
          <Icon name={next.icon} />
          {narrow ? next.time : t.gauges.heat.next[next.what](next.time)}
        </span>
      )}
    </span>
  );
}
