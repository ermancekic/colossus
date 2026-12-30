import type { AlertCode, Gauge, Hud } from '../../generated/types';
import { capital, t, type Gait } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';
import { Turn } from '../parts/Turn';
import { isStill } from './danger';
import { areUp, areUpAhead, factsOf, iconOf, isHot, nextOf } from './dunes';
import { deepOf, seaOf } from './tide';
import { edgeOf } from './wood';

/** The worry that begins shortly before the number is too much. It gives it its color. */
export const WARNS: Record<Gauge, AlertCode> = { stir: 'stirring', heat: 'heat', bloom: 'edge', draft: 'deep' };

const { number, percent, span } = t.format;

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
  bloom: ({ limit, causes, caps }) => {
    const words = t.gauges.bloom;
    return [words.does, words.holds(limit), caps && words.caps(caps), words.drives(causes)];
  },
  draft: ({ value }, hud) => {
    const words = t.gauges.draft;
    const deep = deepOf(hud);
    return [words.weighs(percent(value)), deep && (deep.over > 0 ? words.costs(deep) : words.dry), words.ebb];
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

/** What stands beside the number: what comes next, and when. */
export function nextTo(hud: Hud) {
  const edge = edgeOf(hud);
  if (edge) {
    const { calls, out } = t.gauges.bloom.next;
    if (edge.calls) return { icon: 'fungal', time: edge.calls, words: calls(edge.calls) } as const;
    return edge.out === null ? null : ({ icon: 'fungal', time: edge.out, words: out(edge.out) } as const);
  }
  const deep = seaOf(hud)?.deep;
  if (deep) {
    const { wave, out } = t.gauges.draft.next;
    if (deep.ticks > 0) return null;
    if (deep.next !== null) return { icon: 'sea', time: span(deep.next), words: wave(span(deep.next)) } as const;
    return deep.out === null ? null : ({ icon: 'steady', time: span(deep.out), words: out(span(deep.out)) } as const);
  }
  const next = nextOf(hud);
  if (!next || !hud.land) return null;
  const time = span(next.ticks);
  return { icon: iconOf(next.what, hud), time, words: t.gauges.heat.next[next.what](time) };
}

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
 * beside it when the next thing comes, where that matters. The tip has the words.
 */
export function LandNumber() {
  const now = useHud((hud) => {
    const { land, alerts, beast } = hud;
    if (!land) return null;
    const { gauge, value, trend, over, awake, ticks } = land;
    const limit = listens(land);
    const blooms = gauge === 'bloom';
    /** As it stands below the belt: people, how much a deep lets pass, or a part of a hundred. */
    const told = (narrow: boolean) => {
      if (blooms) return t.gauges.bloom.number(number(value), number(land.limit), narrow);
      if (gauge !== 'draft') return percent(value);
      const { inside, number: until } = t.gauges.draft;
      return awake ? inside(percent(land.limit), narrow) : until(span(ticks ?? 0), percent(land.limit), narrow);
    };
    return {
      gauge,
      over,
      wide: told(false),
      brief: told(true),
      trend: Math.sign(trend),
      level: Math.max(
        alerts.find(({ code }) => code === WARNS[gauge])?.level ?? 0,
        limit !== null && value >= limit ? 2 : 0,
        // More of them than anybody could hold.
        blooms && value > land.limit ? 2 : 0,
      ),
      next: nextTo(hud),
      tip: [
        blooms || gauge === 'draft' ? told(false) : `${t.gauges[gauge].name}: ${percent(value)}`,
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
      <span
        className="land over"
        role="img"
        aria-label={words.over.text}
        data-tip={`${words.over.text}\n${words.over.about}`}
      >
        <Icon name={gauge} />
        <Icon name="check" />
      </span>
    );
  return (
    <span
      className={`land level-${level}`}
      role="meter"
      aria-label={words.name}
      aria-valuenow={parseInt(now.wide)}
      aria-valuetext={now.wide}
      data-tip={tip}
    >
      <Icon name={gauge} />
      <strong>{now.brief}</strong>
      {trend !== 0 && <Turn up={trend > 0} good={trend < 0} />}
      {next && (
        <span className="next" aria-label={next.words} data-tip={capital(next.words)}>
          <Icon name={next.icon} />
          {next.time}
        </span>
      )}
    </span>
  );
}
