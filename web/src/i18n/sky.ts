/** What we say of the sky: the hour, the weather on the road, a light in the dark, and what is told by the fire. */
import type { DayPart, FireTale, LoneLight, Loss, SkyEffect, SkyPower, Weather } from '../generated/types';
import { format as f } from './format';
import { capital } from './lands';
import { deedsOfTheRoad } from './tales';

/**
 * What more or less of it means for us, in the middle of a sentence. How far we
 * are heard is told by the number of a land that listens.
 */
const powers: Record<SkyPower, readonly [less: string, more: string] | null> = {
  sight: ['nobody sees far', 'we see farther'],
  rope: ['ropes are slow', 'ropes are quick'],
  aim: ['arrows go astray', 'arrows find their mark'],
  fire: ['fires go out', 'fires spread'],
  garden: ['gardens hardly grow', 'gardens grow faster'],
  sway: ['the decks stand still', 'the decks sway'],
  pace: ['the beast is slower', 'the beast is faster'],
  strain: ['every step is light', 'every step is hard'],
  recovery: ['rest gives less', 'rest gives more'],
  hunger: ['everybody eats less', 'everybody eats more'],
  noise: null,
};
/** So many of them are told. The rest is not worth a sentence. */
const TOLD = 3;

/** What is not as usual now, the strongest first. */
function now(effects: readonly SkyEffect[]): string {
  const strongest = effects.toSorted((a, b) => Math.abs(b.amount) - Math.abs(a.amount));
  const told = strongest.flatMap(({ what, amount }) => powers[what]?.[amount > 0 ? 1 : 0] ?? []).slice(0, TOLD);
  return told.length > 0 ? `${capital(f.list(told))}.` : '';
}

/** More than this are only counted. */
const NAMED = 3;

export const hours = {
  names: { morning: 'Morning', day: 'Day', evening: 'Evening', night: 'Night' } satisfies Record<DayPart, string>,
  nightIn: (time: string) => `Night falls in ${time}.`,
  dawnIn: (time: string) => `Dawn in ${time}.`,
  /** On the last stretch the day waits for us, and the night goes along. */
  lastLight: 'From here on it stays light, as far as the Sunvale.',
  lastNight: 'The last night is as long as our way through it.',
  now,
  /** Beside a death at night, when a lamp burns for each of us. */
  lampOut: 'A lamp goes out.',
  /** Written small across the sky once the night has fallen. */
  nightfall: (lamps: number) => `Night. ${capital(f.words(lamps))} ${lamps === 1 ? 'lamp' : 'lamps'}.`,
  /** And in the morning. `dead`: who has died since then. `whole`: nobody has left us either. `null`: nobody has counted. */
  daybreak: (night: { dead: readonly string[]; whole: boolean } | null): string => {
    const light = 'It is getting light.';
    if (!night) return light;
    const { dead, whole } = night;
    if (dead.length === 0) return whole ? `${light} Nobody is missing.` : light;
    const who = dead.length > NAMED ? `${capital(f.words(dead.length))} of us` : f.list(dead);
    return `${light} ${who} ${dead.length === 1 ? 'does' : 'do'} not see it.`;
  },
  /** What the beast needs in a night. */
  sleep: {
    lies: (beast: string, left: string) => `${beast} sleeps: ${left} more`,
    slept: (beast: string) => `${beast} has slept enough`,
    /** The last moment to lie down. */
    last: (time: string) => `Last chance to sleep (Q): ${time}`,
    about: 'It needs that much in every night. Without it every step is harder the next day.',
  },
  /** Told in the morning, and for as long as it lasts. After some nights nobody counts them any more. */
  slept: (beast: string, sleepless: number): string => {
    if (sleepless === 0) return `${beast} has slept well.`;
    const nights = sleepless === 1 ? 'did not sleep' : `has not slept for ${sleepless > 2 ? 'nights' : 'two nights'}`;
    return `${beast} ${nights}. Every step is harder until it has.`;
  },
  /** What the beast has to do for the evening circle, and what is going on once it stands. `left`: until they sit. */
  circle: {
    ask: 'Rest (Q) for a story by the fire',
    gathers: (left: string) => `They gather by the fire: ${left}`,
  },
  circleAbout: 'Once a night, if the beast stands still long enough. It lifts the spirit and ends all mourning.',
};

/** What the advice depends on. Whatever is not said is not so. */
export interface WeatherFacts {
  /** It is over us already. */
  here: boolean;
  /** Something of ours stands on decks. */
  high?: boolean;
  /** Everybody holds on. */
  holds?: boolean;
  /** No gust is on its way: something else asks for us, or that was the last one. */
  still?: boolean;
  /** Somebody in this land listens for us. */
  heard?: boolean;
  /** Somebody is on the ground. */
  down?: boolean;
}

interface WeatherWords {
  name: string;
  begins: string;
  ends: string;
  /** What it is, for whoever asks its cloth on the belt. */
  about: string;
  /** What to do about it, and why. */
  advice: (facts: WeatherFacts) => string;
  /** What the beast makes of it. */
  mood: readonly [likes: string, hates: string];
}

export const skies: Record<Weather, WeatherWords> = {
  rain: {
    name: 'Rain',
    begins: 'It begins to rain.',
    ends: 'The rain is behind us.',
    about: 'It drowns fires and waters the gardens, and wet ropes are slow.',
    advice: ({ here, heard }) => {
      if (heard) return here ? 'It drowns half our noise. Be loud now.' : 'It will drown half our noise. Be loud then.';
      return here ? 'Whoever is down there needs longer to come home (H).' : 'Wet ropes are slow. Fetch now.';
    },
    mood: ['likes the rain', 'is wet to the skin'],
  },
  storm: {
    name: 'Storm',
    begins: 'The storm is here.',
    ends: 'The storm has let go of us.',
    about: 'Its gusts tear at High Decks, and at whoever hangs on a rope.',
    advice: ({ here, high, holds, still, down }) => {
      if (!high && !down) return 'We built low. Let it blow.';
      if (holds) return 'All hold on, nobody works. Let go (X) between the gusts.';
      if (still) return 'The wind holds its breath.';
      if (!here) return 'Hold on (X) whenever the flags stand straight.';
      return high ? 'Hold on (X) before it comes.' : 'If somebody hangs on a rope now, hold on (X).';
    },
    mood: ['likes the storm', 'hates the storm'],
  },
  fog: {
    name: 'Fog',
    begins: 'The fog closes around us.',
    ends: 'The fog is behind us.',
    about: 'Nobody sees far in it, neither we nor they.',
    advice: ({ here }) =>
      here ? 'Nobody finds us in here. Roar (T) tears it open.' : 'Nobody finds us in there but the Frost.',
    mood: ['likes the fog', 'hates the fog'],
  },
  sandstorm: {
    name: 'Sandstorm',
    begins: 'The sand is here.',
    ends: 'The sand settles.',
    about: 'It hides the sun, and grinds down whoever is on the ground.',
    advice: ({ here, down }) => {
      if (down) return here ? 'Blow the horn (H). It grinds them down.' : 'Blow the horn (H) before it comes.';
      return here ? 'Let nobody climb down now.' : 'Let nobody climb down when it comes.';
    },
    mood: ['likes the sand', 'has sand in its eyes'],
  },
};

/** The weather as a worry. */
export const weather = {
  comes: (name: string, time: string) => `${name} in ${time}`,
  lasts: (name: string, time: string) => `${name}, ${time} more`,
  /** Fog after a roar. */
  torn: (name: string, time: string) => `${name}, torn open: ${time}`,
  gust: (name: string, time: string) => `${name}: gust in ${time}`,
  /** On the belt. The times hold as long as the beast goes on as it does. */
  ahead: (begins: string, ends: string) => `Here in ${begins}, behind us in ${ends} if we go on like this.`,
  over: (ends: string) => `Behind us in ${ends} if we go on like this.`,
};

/** A single light by the road at night: what a scout sees in it, and what it was. */
export const lights: Record<LoneLight, { scouted: string; reached: string }> = {
  camp: { scouted: 'Our scout sees people around it.', reached: 'A campfire. Somebody gets up and looks at us.' },
  fireflies: { scouted: 'Our scout says it is a tree.', reached: 'A tree full of fireflies. Nobody says a word.' },
  nothing: { scouted: 'Our scout does not like it.', reached: 'There is nothing here, and no light.' },
};

/** What is told of our dead by the fire. Each of them has one story, and it is always the same. */
const stories: readonly ((name: string) => string)[] = [
  (name) => `the one about ${name} and the soup`,
  (name) => `the one about ${name} and the goat that was not ours`,
  (name) => `the one about ${name} at the wrong end of the ladder`,
  (name) => `how ${name} argued with the beast for a whole night, and lost`,
  (name) => `the one about ${name} and the left boot`,
  (name) => `how ${name} sang once, and why nobody asked for more`,
  (name) => `the one about ${name}, who feared nothing but geese`,
  (name) => `what ${name} shouted at the Frost, every word of it`,
];
/** What they do when the story is over. */
const silences: Record<Loss, string> = {
  shaken: 'Everybody sits a little closer to the middle.',
  left_behind: 'Somebody looks back at the road.',
  starved: 'Nobody leaves anything in the bowl.',
  frozen: 'Somebody puts more wood on the fire.',
  fell: 'Somebody ties a knot again that was tied already.',
  offered: 'Nobody looks at the altar.',
  devoured: 'Nobody looks at the beast.',
  torn: 'They listen for howling. There is none.',
  slain: 'Then they sharpen what has to be sharp.',
  shot: 'Then they sharpen what has to be sharp.',
  crushed: 'Nobody laughs as loudly as it deserves.',
  burnt: 'They sit a little farther from the fire.',
  pecked: 'A bird calls, and everybody looks up.',
  swallowed: 'Nobody puts an ear to the ground.',
  fever: 'Somebody coughs, and everybody looks.',
  went_alone: 'One blanket stays folded.',
  nursed: 'Somebody wonders how far twelve candles burn.',
  came_in_spring: 'Everybody laughs too early.',
  gave_up: 'One place by the fire stays free, in case.',
  stayed: 'Somebody waves into the dark, just in case.',
  drowned: 'Somebody asks who of us can swim. Two hands go up.',
  taken: 'Every time something creaks up there, they all look up.',
  given: 'Nobody says what we got for it.',
  turned: 'They leave out how it ends.',
};

/** Told in the evening circle. */
export function fireside(tale: FireTale): string {
  // On the first evening nothing has happened yet that is worth a story.
  if (tale.of === 'road') return 'They tell how each of them came aboard. No two of the stories agree.';
  if (tale.of === 'choice') return `They tell it once more: ${deedsOfTheRoad[tale.ending]}`;
  const letters = [...tale.name].reduce((sum, letter) => sum + letter.charCodeAt(0), 0);
  return `They tell ${stories[letters % stories.length]!(tale.name)}. ${silences[tale.loss]}`;
}
