/** What we say of the lands: what each is called and has done to others, and the one number it judges us by. */
import type {
  Biome,
  Gauge,
  LandCause,
  LandHud,
  LandReason,
  MarkKind,
  MarkState,
  Pace,
  SiteKind,
} from '../generated/types';
import { format as f } from './format';

interface LandWords {
  /** Always behind "the". Wider than 80 pixels in bold letters it does not fit on the card of a fork. */
  name: string;
  /** What they did wrong who lived there before us. It is the rule of the land as well. */
  lesson: string;
  about: string;
  /** What gives the same as elsewhere, but is something else. */
  sites?: Partial<Record<SiteKind, string>>;
  /** Told at the border if we did better than they. */
  behind?: string;
  /** Told at the end: we did better than they, or no better. */
  passed: readonly [better: string, alike: string];
  /** The same if we did not arrive either. */
  lost?: readonly [better: string, alike: string];
}

export const lands: Record<Biome, LandWords> = {
  meadow: {
    name: 'Meadowlands',
    lesson: 'They thought there was time.',
    about: 'The road is long and flat. The beast grazes when it rests.',
    passed: ['We did not think there was time.', 'We, too, thought there was time.'],
  },
  highland: {
    name: 'High Fells',
    lesson: 'They took the short way.',
    about: 'The road is short and steep. It tires the beast, and no grass grows by it.',
    passed: ['We took the short way, and paid for it.', 'We took the short way, and nobody asked for the price.'],
    lost: ['We took the short way, and paid for it.', 'We took the short way, and the price came later.'],
  },
  ruins: {
    name: 'Fallen City',
    lesson: 'They were too loud.',
    about: 'Everybody here has been asleep for three hundred years, and every noise of ours wakes them a little.',
    sites: { grove: 'Old beams', berries: 'Wild garden', rock: 'Masonry' },
    behind: 'The city sleeps on behind us. In one window a lamp burns, and somebody waves with both hands.',
    passed: ['We were quieter than they were.', 'We were as loud as they were. But our town has legs.'],
    lost: ['We were quieter than they were. It was not enough.', 'We were as loud as they were.'],
  },
};

const sites: Record<SiteKind, string> = {
  grove: 'Grove',
  berries: 'Berries',
  rock: 'Rock',
  herbs: 'Healing herbs',
  travellers: 'Travelers',
};
export const siteName = ({ kind, biome }: { kind: SiteKind; biome: Biome }): string =>
  lands[biome].sites?.[kind] ?? sites[kind];

/** The same thing once, or several of it. */
const some = (count: number, one: string, more: string) => (count === 1 ? one : `${f.words(count)} ${more}`);

/** What drives the number, as we would say it. The pace has words of its own. */
const reasons: Record<Exclude<LandCause, 'pace'>, (count: number) => string> = {
  drum: () => 'the drum',
  building: (count) => some(count, 'a building site', 'building sites'),
  creaking: (count) => some(count, 'a house creaking on its deck', 'houses creaking on decks'),
  breaking: (count) => some(count, 'a gatherer at work', 'gatherers at work'),
  fighting: () => 'the fighting',
  growling: () => 'the growling of the beast',
  ringing: () => 'the bell',
};

/** How the beast goes: what is asked of it, or `still` while it stands and everybody holds on. */
export type Gait = Pace | 'still';
const gaits: Record<Gait, string> = {
  still: 'nobody breathes',
  rest: 'we stand still',
  slow: 'soft steps',
  steady: 'a steady walk',
  fast: 'our hurry',
};

const tell = ({ cause, count }: LandReason, gait: Gait) => (cause === 'pace' ? gaits[gait] : reasons[cause](count));
const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

interface GaugeWords {
  name: string;
  /** The worry shortly before it is too much, and what helps. */
  warns: string;
  remedy: (still: boolean) => string;
  /** It was too much. The time that is left follows. */
  ends: string;
  /** It was too much, and it does not get better. */
  lasts: string;
  /** Nothing is left to fear. `short`: for a narrow belt. */
  over: { text: string; short: string; about: string };
  /** What happens at the limit, and when, if everybody goes on like this. */
  limit: string;
  soon: (time: string) => string;
  /** What each pace does to it, and what every blow and the horn do. */
  paces: Record<Pace, string>;
  loud: string;
  /** At the fork: what of our town does not go with it. */
  meets: (causes: readonly LandReason[]) => string;
  suits: string;
  suitsNot: string;
}

export const gauges: Record<Gauge, GaugeWords> = {
  stir: {
    name: 'What the city hears of us',
    warns: 'Something turns over in its sleep',
    remedy: (still) => (still ? 'Good. It will settle down again.' : 'Stand still (Q).'),
    ends: 'They lose us in',
    lasts: 'They find us for as long as they hear us.',
    over: {
      text: 'Nobody left to wake',
      short: 'all gone',
      about: 'We may be as loud as we like until the border.',
    },
    limit: 'At 100% they are up.',
    soon: (time) => `At this rate they are up in ${time}.`,
    paces: {
      rest: 'The city settles down again.',
      slow: 'Soft steps. The city settles a little.',
      steady: 'The city hears every step.',
      fast: 'The city hears nothing but us.',
    },
    loud: 'It is loud: the city hears it, too.',
    meets: (causes) =>
      causes.length === 0
        ? 'They listen. We are quiet.'
        : `They listen: ${f.list(causes.map(({ cause, count }) => brief[cause]?.(count) ?? ''))}`,
    suits: 'Our town is quiet enough to walk past them while they sleep.',
    suitsNot: 'All of that is loud. Finish what you build, and take the drummer off the drum before we go in.',
  },
};

/** For the card of a fork, where there is one line for all of it. */
const brief: Partial<Record<LandCause, (count: number) => string>> = {
  drum: () => 'a drum',
  building: (count) => `${f.number(count)} ${count === 1 ? 'site' : 'sites'}`,
  creaking: (count) => `${f.number(count)} on decks`,
};

/** Why the number is what it is: the strongest reasons, first what drives it, then what holds it back. */
export function reasonsOfLand({ causes }: Pick<LandHud, 'causes'>, gait: Gait): string[] {
  const told = (sign: number) =>
    causes
      .filter(({ change }) => change * sign > 0)
      .map((reason) => tell(reason, gait))
      .join(', ');
  const [drives, helps] = [told(1), told(-1)];
  return [drives && `${capital(drives)}.`, helps && `What helps: ${helps}.`].filter(Boolean);
}

/** `last`: on the stretch before the gate. `empty`: nobody is left there to be woken. */
interface MarkFacts {
  state: MarkState;
  last: boolean;
  empty: boolean;
}

/** Places on the belt that are no sites. */
export const marks: Record<MarkKind, { name: string; about: (facts: MarkFacts) => string }> = {
  bell: {
    name: 'The Ringer',
    about: ({ state, last, empty }) => {
      if (state === 'over') return 'His watch is over.';
      if (empty) return 'Nobody is left to hear him.';
      if (state === 'active') return 'Every stroke wakes the city. Answer him with the horn (H).';
      return last
        ? 'He guards the last street, and here he never sleeps. Answer him with the horn (H).'
        : 'He sleeps standing up. If we are loud when we get there, he wakes and rings his bell.';
    },
  },
};
