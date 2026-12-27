import { ui } from '../../assets/manifest';
import type { Alert, BeastHud, Hud, MoodCause, Offence, Weather } from '../../generated/types';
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

/** Angry enough for a warning: then the card is about its anger, and not about its mood. */
const isRaging = (alerts: readonly Alert[]) => alerts.some(({ code }) => code === 'beast_angry');

/** Driven on, held by chains, or eye to eye with the Wyrm: it bares its teeth, whatever its mood. */
const isFurious = ({ deeds, war }: Pick<Hud, 'deeds' | 'war'>) =>
  deeds.goaded > 0 || war.chains > 0 || war.wyrm !== null;
/** Somebody is on the way to the altar, the town burns, or there are foes at its legs: nobody smiles or sleeps then. */
const isGrim = ({ deeds, war }: Pick<Hud, 'deeds' | 'war'>) =>
  deeds.offering !== null || war.fires > 0 || war.aboard + war.climbing + war.on_ground > 0;

/** The face is for the most important thing about the beast, the same that its head in the picture shows. */
export function temperOf(hud: Pick<Hud, 'beast' | 'alerts' | 'deeds' | 'war'>): Temper {
  const { beast, alerts } = hud;
  const { motion, mood } = beast;
  const has = (code: Alert['code']) => alerts.some((alert) => alert.code === code);
  const raging = isRaging(alerts);
  const grim = isGrim(hud);
  const face = raging
    ? 'angry'
    : motion === 'dead'
      ? 'blink'
      : motion === 'exhausted'
        ? 'tired'
        : isFurious(hud)
          ? 'angry'
          : has('beast_hurt')
            ? 'hurt'
            : has('beast_hungry')
              ? 'hungry'
              : has('beast_tired') || grim
                ? 'tired'
                : motion === 'resting'
                  ? 'sleep'
                  : ((['tired', 'tired', 'calm', 'calm', 'happy'] as const)[step(mood)] ?? 'calm');
  if (raging) return { word: t.beast.angry, value: beast.anger, measure: t.beast.anger, tone: 'poor', face };
  // Below bared teeth "Calm" would be a lie.
  const word = hud.deeds.goaded > 0 ? t.beast.goaded : isFurious(hud) ? t.beast.fights : t.beast.moods[step(mood)]!;
  return { word, value: mood, measure: t.beast.mood, tone: mood >= 400 ? 'good' : mood >= 200 ? 'fair' : 'poor', face };
}

export interface Reason {
  /** `anger`: what the anger comes from, which may be over by now. */
  cause: MoodCause | 'anger';
  /** `none`: nothing against us, but it would do the beast good. */
  sign: 'good' | 'bad' | 'none';
  text: string;
}

/** The reason for its mood that says the same, as long as it lasts. `null`: a blow is over at once. */
const LASTS: Record<Offence, MoodCause | null> = {
  blows: null,
  hooks: null,
  hunger: 'fed',
  weariness: 'rested',
  lean: 'balance',
  load: 'load',
  haste: 'pace',
  cold: 'cold',
  pain: 'pain',
  memory: 'memory',
  cruelty: 'cruelty',
  weather: 'weather',
};

/**
 * Why it feels that way, what matters most first. While it is angry what made
 * it so, while it is well the strongest reasons, otherwise what speaks against
 * us, or at least what is missing. `weather`: what is over us, by its name.
 */
export function reasonsOf(beast: BeastHud, alerts: readonly Alert[], weather: Weather | null = null): Reason[] {
  const { causes, misses, grudge, mood, offence } = beast;
  const all = causes.map(({ cause, weight }): Reason => {
    const [good, bad] = cause === 'weather' && weather ? t.skies[weather].mood : t.causes[cause];
    if (weight >= 0) return { cause, sign: 'good', text: good };
    return { cause, sign: 'bad', text: cause === 'memory' && grudge ? t.grudges[grudge] : bad };
  });
  const bad = all.filter(({ sign }) => sign === 'bad');
  const good = all.filter(({ sign }) => sign === 'good');
  if (isRaging(alerts)) {
    const lasts = offence === 'blows' && grudge === 'wounds' ? 'memory' : offence && LASTS[offence];
    const still = bad.find(({ cause }) => cause === lasts);
    const past = offence ? t.offences[offence] : t.beast.stillAngry;
    const first: Reason[] = still
      ? [still]
      : offence || bad.length === 0
        ? [{ cause: 'anger', sign: 'bad', text: past }]
        : [];
    return [...first, ...bad.filter((reason) => reason !== still), ...good];
  }
  if (mood >= WELL) return all;
  const wants = misses && t.misses[misses];
  const missing: Reason[] = misses && wants && bad.length === 0 ? [{ cause: misses, sign: 'none', text: wants }] : [];
  // A little of it may still be there, but what counts is that it wants more.
  return [...bad, ...missing, ...good.filter(({ cause }) => cause !== missing[0]?.cause)];
}
