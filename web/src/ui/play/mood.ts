import { ui } from '../../assets/manifest';
import type { Alert, BeastHud, MoodCause } from '../../generated/types';
import { t } from '../../i18n';

type Face = keyof typeof ui.portrait.tags;

/** From this mood on it is well, permille. Below it the card tells what is wrong. */
const WELL = 600;
/** Which of the five words for the mood fits, 0 the worst. */
const step = (mood: number): number => Math.min(4, Math.floor(mood / 200));

/** One feeling, told by the word, the bar, the face and the reasons alike. */
export interface Temper {
  word: string;
  /** What the bar shows, permille: the mood, or how close it is to shaking us off. */
  value: number;
  measure: string;
  tone: 'good' | 'fair' | 'poor';
  face: Face;
}

/** The face is for the most important thing about the beast. */
export function temperOf(beast: BeastHud, alerts: readonly Alert[]): Temper {
  const { motion, mood } = beast;
  const has = (code: Alert['code']) => alerts.some((alert) => alert.code === code);
  const angry = has('beast_angry');
  const raging = angry || motion === 'bristling' || motion === 'shaking';
  const face = raging
    ? 'angry'
    : motion === 'exhausted' || motion === 'dead'
      ? 'sleep'
      : has('beast_hurt')
        ? 'hurt'
        : has('beast_hungry')
          ? 'hungry'
          : has('beast_tired')
            ? 'tired'
            : motion === 'resting'
              ? 'sleep'
              : ((['angry', 'calm', 'calm', 'calm', 'happy'] as const)[step(mood)] ?? 'calm');
  const word = t.beast.moods[step(mood)]!;
  if (raging) {
    return {
      word: step(mood) === 0 ? word : t.beast.angry,
      value: beast.anger,
      measure: t.beast.anger,
      tone: 'poor',
      face,
    };
  }
  return { word, value: mood, measure: t.beast.mood, tone: mood >= 400 ? 'good' : mood >= 200 ? 'fair' : 'poor', face };
}

export interface Reason {
  cause: MoodCause;
  /** `none`: nothing against us, but it would do the beast good. */
  sign: 'good' | 'bad' | 'none';
  text: string;
}

/**
 * Why it feels that way, what matters most first. While it is well the
 * strongest reasons, otherwise what speaks against us, or at least what is
 * missing.
 */
export function reasonsOf({ causes, misses, grudge, mood }: BeastHud): Reason[] {
  const all = causes.map(({ cause, weight }): Reason => {
    if (weight >= 0) return { cause, sign: 'good', text: t.causes[cause][0] };
    return { cause, sign: 'bad', text: cause === 'memory' && grudge ? t.grudges[grudge] : t.causes[cause][1] };
  });
  if (mood >= WELL) return all;
  const bad = all.filter(({ sign }) => sign === 'bad');
  const good = all.filter(({ sign }) => sign === 'good');
  const missing: Reason[] =
    misses && bad.length === 0 ? [{ cause: misses, sign: 'none', text: t.misses[misses] ?? '' }] : [];
  // A little of it may still be there, but what counts is that it wants more.
  return [...bad, ...missing, ...good.filter(({ cause }) => cause !== missing[0]?.cause)];
}
