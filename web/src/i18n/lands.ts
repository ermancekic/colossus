/** What we say of the lands: what each is called and has done to others, and the one number it judges us by. */
import type {
  Biome,
  BloomSource,
  LandCause,
  LandHud,
  LandReason,
  Lull,
  MarkKind,
  MarkState,
  Pace,
  RoadSign,
  SiteKind,
} from '../generated/types';
import { HEAT_STEPS } from '../generated/layout';
import { format as f } from './format';

interface LandWords {
  /** Always behind "the". Wider than 80 pixels in bold letters it does not fit on the card of a fork. */
  name: string;
  /** What they did wrong who lived there before us. It is the rule of the land as well. */
  lesson: string;
  about: string;
  /** What gives the same as elsewhere, but is something else. */
  sites?: Partial<Record<SiteKind, string>>;
  /** What can be seen from the fork, where the usual words would mislead, and what it means. */
  signs?: Partial<Record<RoadSign, readonly [name: string, about: string]>>;
  /** What the short guide says of it, where it goes by a number of its own. */
  rule?: string;
  /** Told at the border if we did better than they. `basket`: what we were given for it, empty if there was no room. */
  behind?: (basket: string) => string;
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
    signs: {
      crows: ['Many beds', 'More of them sleep there than elsewhere. That only counts if they get up.'],
      calm: ['Few beds', 'Fewer of them sleep there than elsewhere, if anybody gets up at all.'],
      clouds: ['Clouds', 'Clouds hang over the roofs. If they bring rain, it drowns half of our noise.'],
    },
    rule: 'The Fallen City wakes from noise: stand still (Q). If they get up, hold on (X), too.',
    behind: (basket) =>
      basket
        ? `The city sleeps on behind us. From a window with a lamp somebody lets down a basket: ${basket}.`
        : 'The city sleeps on behind us. In one window a lamp burns, and somebody waves with both hands.',
    passed: ['We were quieter than they were.', 'We were as loud as they were. But our town has legs.'],
    lost: ['We were quieter than they were. It was not enough.', 'We were as loud as they were.'],
  },
  desert: {
    name: 'Dune Sea',
    lesson: 'They rested in the wrong place.',
    about:
      'By day a rest is worth something only in the shade, and the only shade lies between the ribs of those who stopped here before us.',
    sites: { grove: 'Wreck', berries: 'Desert fruit', rock: 'Red rock' },
    signs: {
      crows: [
        'Many mounds',
        'More of them lie in the shade there than elsewhere. The clan behind us is stronger, too.',
      ],
      calm: ['Few mounds', 'Fewer of them lie in the shade there than elsewhere. The clan behind us is weaker, too.'],
      clouds: ['Dust', 'Sand flies over that road. It hides the sun, and wears down whoever is on the ground.'],
    },
    rule: 'In the Dune Sea rest only in the shade, the dark strips on the belt. If somebody gets up there, walk on (E) into the light. At night walk on, too.',
    behind: () => 'Behind us the wind smooths the dunes. There is no hollow in them the size of our beast.',
    passed: ['We did not stop where they stopped.', 'We stopped where they stopped. But we got up again.'],
    lost: ['We did not stop where they stopped. We only stopped later.', 'We stopped where they stopped.'],
  },
  fungal: {
    name: 'Sporewood',
    lesson: 'They were happy here.',
    about:
      'It grows on our own roofs. Cut in time it is a meal, forgotten it bursts and makes us happy. And at its edge the wood wants to keep whoever is.',
    sites: { grove: 'Giant stems', berries: 'Good caps', rock: 'Mossy stones', herbs: 'Glowing moss' },
    signs: {
      crows: ['Music', 'More of the Hosts live there than elsewhere, and they love company.'],
      calm: ['Hardly any music', 'Fewer of the Hosts live there than elsewhere.'],
    },
    rule: 'In the Sporewood whoever is in bloom wants for nothing. At its edge the wood calls them: hold on (X) then, and do not stop.',
    behind: () =>
      'Behind us the lamps go on between the stems, one after the other. Nobody of ours is there to see it.',
    passed: ['We left while it was still beautiful.', 'We left. Not everybody came along.'],
    lost: ['We left while it was still beautiful. It never was again.', 'Not everybody left. Perhaps they were right.'],
  },
  sea: {
    name: 'Shallow Sea',
    lesson: 'They kept everything.',
    about:
      'The water carries half of us and washes the red off. But before every deep stands a mark, and whatever is above it the sea takes.',
    sites: { grove: 'Driftwood', berries: 'Shoal', herbs: 'Sea herbs' },
    signs: {
      crows: ['Many stilts', 'More of the Herons live there than elsewhere. They reach for whatever stands high.'],
      calm: ['Few stilts', 'Fewer of the Herons live there than elsewhere.'],
      clouds: ['Clouds', 'Clouds hang over the water. They bring rain, or fog.'],
    },
    rule: 'In the Shallow Sea a deep lets only so much pass. What is too much has to go overboard, or we wait for the ebb (Q). In there hold on (X), and do not stop.',
    behind: () => 'Behind us the water closes over the road. Nothing of ours lies in it.',
    passed: ['We let go in time.', 'We kept too much, and now the sea keeps it.'],
    lost: ['We let go in time. Perhaps of too much.', 'We kept too much, and now the sea keeps it.'],
  },
};

const sites: Record<SiteKind, string> = {
  grove: 'Grove',
  berries: 'Berries',
  rock: 'Rock',
  herbs: 'Healing herbs',
  travellers: 'Travelers',
};
export const siteName = ({ kind, biome, drifts }: { kind: SiteKind; biome: Biome; drifts?: boolean }): string =>
  drifts ? gauges.draft.drifts.name : (lands[biome].sites?.[kind] ?? sites[kind]);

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
  rain: () => 'the rain',
  sun: () => 'the sun',
  shade: () => 'the shade of the ribs',
  night: () => 'the night',
  frost_near: () => 'the clouds of the Frost',
  sandstorm: () => 'the sand in the air',
  resting: () => 'a beast that stands still',
  ripe: (count) => some(count, 'a ripe cap', 'ripe caps'),
  hosts: (count) => some(count, 'a Host among us', 'Hosts among us'),
  dead: (count) => some(count, 'one of our dead', 'of our dead'),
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
export const capital = (text: string) => `${text.charAt(0).toUpperCase()}${text.slice(1)}`;

/** How often we would have to stand still at the steady pace, and how long in all. Or how many roofs we have, and hands to keep them clean. */
interface Halts {
  stops: number;
  ticks: number;
  amount: number;
  hands: number;
  /** So long the beast has to rest before that, because its strength does not last. */
  rest: number;
}

interface GaugeWords {
  name: string;
  /** The worry shortly before it is too much, and what helps. */
  warns: string;
  /** In danger there is room for a few words only. */
  warnsBriefly: string;
  /** It was too much. The time that is left follows. */
  ends: string;
  /** It was too much, and it does not get better. */
  lasts: string;
  /** Nothing is left to fear. `short`: for a narrow belt. */
  over: { text: string; about: string };
  /** What happens at the limit, and when, if everybody goes on like this. */
  limit: string;
  soon: (time: string) => string;
  /** What each pace does to it. */
  paces: Record<Pace, string>;
  /** At the fork: what it will cost us, in time, and in the tip where that comes from. */
  meets: (halts: Halts) => string;
  /** `road`: the time without them. */
  meetsAbout: (halts: Halts & { road: number }, causes: readonly LandReason[]) => string;
}

interface StirWords extends GaugeWords {
  remedy: (facts: { still: boolean; holds: boolean }) => string;
  /** Why nobody minds for now, whatever the number says. */
  lulls: Record<Lull, string>;
  /** Somebody in sight hears better than all the others. */
  watched: (limit: string) => string;
  /** What every blow and the horn do to it. */
  loud: string;
}

/** What the time beside the heat runs to. `rises`: the beast has lain down in the sun. */
export type Next = 'rises' | 'sun' | 'cool' | 'light' | 'shade' | 'border' | 'gate';

/** Where we are in the dunes. Whatever is `null` is not so. */
export interface DuneFacts {
  /** Who lies in the shade we are in: nobody, or so many. */
  shade: number | null;
  /** Something else keeps the sun off us: it gets cooler. */
  cools: boolean;
  /** The beast stands, or is told to. */
  still: boolean;
  /** Time to the next shade, or else to the end of the dunes. */
  next: string | null;
  border: string | null;
  /** The beast has the strength to hurry as far as that. */
  hurries: boolean;
  /** So long it has to rest first, or it drops on the way there. */
  rest: string | null;
  /** It walks slowly. */
  slow: boolean;
  /** They walk about, and a step takes little strength. */
  dark: boolean;
}

interface HeatWords extends GaugeWords {
  remedy: (facts: DuneFacts) => string;
  /** The beast is worn out where it should not rest for long. */
  tired: (facts: DuneFacts) => string;
  /** While it lies there, until it is as cool as this. */
  remedyLying: (limit: string) => string;
  /** Beside the number: what comes next, and when. */
  next: Record<Next, (time: string) => string>;
  /** What so much heat does to us, permille. */
  does: (heat: number) => string;
  /** The next shade, and how hot it is by then. `still`: we would have to walk first. */
  shade: (time: string, heat: string, still: boolean) => string;
  /** The same for the end of the dunes. */
  border: (time: string, heat: string, last: boolean) => string;
  /** `null`: nobody can tell yet. */
  sleepers: (count: number | null) => string;
  /** They are not lying there any more. */
  up: string;
  /** Of those beside whom we are. */
  beside: (count: number) => string;
  /** Until we are out of the one we are in, and until we have cooled down in it. */
  out: (time: string) => string;
  cool: (time: string) => string;
  /** Until the light comes, as long as it is dark. */
  light: (time: string) => string;
  /** Below the worries: what this place is good for now. */
  place: {
    /** The beast stands in the sun. */
    sun: string;
    sunAbout: string;
    free: string;
    freeAbout: string;
    taken: string;
    /** So many of them lie under the forelegs. */
    stomp: (count: number) => string;
    /** The beast stands beside them, and that wakes them soon. */
    stirs: (time: string) => string;
    takenAbout: string;
    /** The beast runs towards them. */
    pounds: string;
    poundsAbout: string;
    night: (time: string) => string;
    /** Without a time: it is as long as our way through it. */
    lastNight: string;
    nightAbout: string;
  };
  /** What haste costs a beast that has less strength than this. */
  sinksIn: (strength: string) => string;
  trapped: {
    /** On the way there, and inside. */
    ahead: string;
    inside: string;
    briefly: string;
    remedy: (facts: { inside: boolean; still: boolean; dark: boolean }) => string;
  };
}

/** As long as a line may be in the middle of a fight. */
const HOLD_AND_WALK = 'Hold on (X), keep walking';

/** What the edge of the wood is about. Whatever is `null` is not so. */
interface EdgeFacts {
  /** Until it calls. `null` while it does. */
  calls: string | null;
  /** Until we are out of the wood. */
  out: string | null;
  /** Until the first one tears away, if we are too slow. */
  tears: string | null;
  loose: number;
  /** Everybody has an arm around somebody, or is told to. */
  holds: boolean;
  /** The beast is worn out, and no command gets it to its feet. */
  lies: boolean;
  /** It hurries, and will be before we are out. */
  drops: boolean;
}

interface BloomWords extends GaugeWords {
  /** Below the belt. `narrow`: without words. */
  number: (blooms: string, hold: string, narrow: boolean) => string;
  /** What it is, and what it is not. */
  does: string;
  holds: (count: number) => string;
  caps: (facts: { growing: number; ripe: number; roofs: number }) => string;
  /** What makes more of us happy. */
  drives: (causes: readonly LandReason[]) => string;
  next: { calls: (time: string) => string; out: (time: string) => string };
  worry: { caps: (house: string) => string; briefly: string; capsRemedy: string };
  edge: {
    soon: (count: number, time: string) => string;
    calls: (count: number) => string;
    /** The one line there is room for when there is danger as well: what to do. */
    briefly: (edge: Pick<EdgeFacts, 'calls' | 'holds'> | null) => string;
    remedy: (facts: EdgeFacts) => string;
  };
  /** On the card of a building. */
  roof: {
    clean: string;
    sprout: (time: string) => string;
    ripe: (time: string) => string;
    red: (time: string) => string;
    hand: (name: string) => string;
    trim: string;
    trimAbout: (food: number) => string;
    grow: string;
    growAbout: string;
    clear: string;
    clearAbout: string;
    /** Nobody cuts anything here. */
    grows: string;
    blooms: (names: readonly string[]) => string;
  };
  /** On the card of somebody. */
  person: {
    name: string;
    about: string;
    from: Record<BloomSource, string>;
    falls: (time: string) => string;
    held: (name: string) => string;
  };
  /** On the card of a place by the road. */
  spores: (chance: string) => string;
}

/** What a deep will do to us, or does. Whatever is `null` or 0 is not so. */
export interface DeepFacts {
  /** Permille that we are too heavy for it. */
  over: number;
  /** Until we are in it, `null` once we are. */
  time: string | null;
  /** How long the ebb takes until we get across dry, and whether the Frost leaves us that time. */
  waits: string;
  patient: boolean;
  /** What the waves take: goods in words, how many buildings, and the one they tear off. */
  takes: string;
  /** All those goods together. */
  pieces: number;
  hurt: number;
  tears: string | null;
  /** What they cost the beast, as a share of its health. */
  chokes: string | null;
  /** Until we are out again, and until the next wave. */
  out: string | null;
  wave: string | null;
  holds: boolean;
  /** The beast stands, or is told to. */
  still: boolean;
  /** It is worn out, and no command gets it to its feet. */
  lies: boolean;
}

interface DraftWords extends GaugeWords {
  /** Below the belt: how long until the next deep, and what it lets pass. `narrow`: without words. */
  number: (time: string, holds: string, narrow: boolean) => string;
  inside: (holds: string, narrow: boolean) => string;
  next: { wave: (time: string) => string; out: (time: string) => string };
  /** In the tip: what we weigh, and what comes of it. */
  weighs: (load: string) => string;
  ebb: string;
  dry: string;
  costs: (facts: DeepFacts) => string;
  worry: {
    ahead: (facts: DeepFacts) => string;
    inside: (facts: DeepFacts) => string;
    briefly: (deep: DeepFacts | null) => string;
    remedy: (facts: DeepFacts) => string;
    /** What it would cost to go in there now, as long as we are not in it. */
    costs: (facts: DeepFacts) => string | undefined;
  };
  /** `wades`: we are in a deep. `lies`: worn out. `rope`: one that holds. `holds`: everybody holds on, and nobody works. */
  swims: {
    worry: (name: string, time: string) => string;
    briefly: string;
    remedy: (facts: { wades: boolean; lies: boolean; rope: boolean; holds: boolean }) => string;
  };
  /** On the belt. */
  mark: (holds: string, over: number) => string;
  /** On the card of whatever drifts by. */
  drifts: { name: string; about: string };
  /** While Herons are here. */
  /** `reach`: a stomp would get them out now. */
  basket: (names: string, count: number, reach: boolean) => string;
}

const heatFrom = (step: number) => f.percent(HEAT_STEPS[step]!);
/** What each step does to us, in the middle of a sentence. */
const HARM = ['every step is harder', 'nothing grows', 'people drop', 'nobody climbs down'] as const;

const tooHot = ({ stops, ticks }: Omit<Halts, 'rest'>) =>
  `Too hot: ${f.number(stops)} ${stops === 1 ? 'stop' : 'stops'} in the shade, ${f.span(ticks)}`;

const heatRemedy = ({ shade, cools, still, next, border, hurries, rest }: DuneFacts): string => {
  if (shade === 0) return still ? 'Good. The shade cools us.' : 'Rest here (Q), in the shade.';
  if (shade !== null) return `${still ? 'Good, but' : 'Rest (Q), but'} walk on (E) as soon as they stir.`;
  if (rest) return catchBreath(rest, still);
  if (cools) return 'Walk on. It is getting cooler.';
  // Bound together, so that no line consists of a key.
  const sooner = hurries ? ', sooner in a hurry\xa0(R)' : '';
  if (next) return `Do not stop here. Shade in ${next}${sooner}.`;
  return `No more shade ahead. We are through in ${border}${sooner}.`;
};

/** Here a rest is worth little, but nothing at all is worse. */
const catchBreath = (rest: string, still: boolean) =>
  still ? `Good. Rest for ${rest}, then walk on (E).` : `Rest (Q) for ${rest}, or it drops on the way.`;

export const gauges: {
  readonly stir: StirWords;
  readonly heat: HeatWords;
  readonly bloom: BloomWords;
  readonly draft: DraftWords;
} = {
  stir: {
    name: 'What the city hears of us',
    warns: 'Something turns over in its sleep',
    warnsBriefly: 'Something turns over',
    remedy: ({ still, holds }) => {
      if (holds) return still ? 'Good. Nobody breathes.' : 'Stand still (Q), too.';
      return `${still ? 'Good.' : 'Stand still (Q).'} Hold on (X) is faster, but nobody works.`;
    },
    ends: 'They lose us in',
    lasts: 'They find us for as long as they hear us.',
    over: {
      text: 'Nobody left to wake',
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
    lulls: {
      edge: 'Out here at the edge they sleep too deep to get up.',
      answer: 'They hold still until we have answered.',
      wyrm: 'They hold their breath until that fight is over.',
      border: 'Almost out. Nobody else gets up.',
    },
    watched: (limit) => `The last watchman hears us from ${limit} on.`,
    meets: ({ stops, ticks }) =>
      stops === 0
        ? 'They listen. We are quiet enough.'
        : `They listen: about ${f.number(stops)} ${stops === 1 ? 'stop' : 'stops'}, ${f.span(ticks)}`,
    meetsAbout: ({ stops }, causes) =>
      [
        stops === 0
          ? 'At a steady walk we get through before anybody wakes.'
          : 'So often we have to stand still and hold on, at a steady walk. Softly (W) it takes fewer, but the road takes longer.',
        ...causes.map(({ cause, count }) => against[cause]?.(count)),
      ]
        .filter(Boolean)
        .join('\n'),
  },
  heat: {
    name: 'How hot we are',
    warns: 'The heat is getting at us',
    warnsBriefly: 'Too hot',
    remedy: heatRemedy,
    tired: (facts) => {
      const { shade, dark, still, slow, next, border, rest } = facts;
      if (shade !== null && !dark) return heatRemedy(facts);
      if (rest) return catchBreath(rest, still);
      const go = still || slow ? 'Walk on (E).' : 'Keep walking.';
      if (dark) return `${go} At night it takes little strength.`;
      return `${go} Its strength lasts ${next ? `to the shade: ${next}` : `until we are through: ${border}`}.`;
    },
    remedyLying: (limit) => `No word of ours reaches it. Below ${limit} it gets up by itself.`,
    next: {
      rises: (time) => `up in ${time}`,
      sun: (time) => `sun in ${time}`,
      cool: (time) => `cool in ${time}`,
      light: (time) => `light in ${time}`,
      shade: (time) => `shade in ${time}`,
      border: (time) => `border in ${time}`,
      gate: (time) => `gate in ${time}`,
    },
    does: (heat) => {
      const now = HARM.filter((_, step) => heat >= HEAT_STEPS[step]!);
      if (now.length === 0) return `From ${heatFrom(0)} on every step is harder, and everybody eats more.`;
      const then = now.length < HARM.length ? ` From ${heatFrom(now.length)} on ${HARM[now.length]}.` : '';
      return `${capital(f.list(['everybody eats more', ...now]))}.${then}`;
    },
    shade: (time, heat, still) =>
      still
        ? `Once we walk on: shade in ${time}. We reach it at ${heat}.`
        : `Shade in ${time}. At this pace we reach it at ${heat}.`,
    border: (time, heat, last) => `No more shade ahead. ${last ? 'The gate' : 'The next land'} in ${time}, at ${heat}.`,
    sleepers: (count) =>
      count === null
        ? 'Nobody can tell yet who lies there.'
        : count === 0
          ? 'Nobody lies there.'
          : `${capital(f.words(count))} ${count === 1 ? 'mound' : 'mounds'} in the sand.`,
    up: 'Those who lay there are up.',
    beside: (count) =>
      count === 0
        ? 'Nobody lies here.'
        : `${capital(f.words(count))} ${count === 1 ? 'mound' : 'mounds'} beside us. Whoever stands for long wakes them.`,
    out: (time) => `Out of the shade in ${time}.`,
    cool: (time) => `Cool in ${time}.`,
    light: (time) => `They walk until it is light: ${time}.`,
    place: {
      sun: 'This is no place to rest',
      sunAbout: 'Out in the sun a rest gives less than half the strength, and it gets hotter all the while.',
      free: 'Nobody lies here. Rest (Q)',
      freeAbout: 'In the shade the beast cools down, and a rest gives its full strength. It counts as sleep, too.',
      taken: 'They lie here. Walk by',
      stomp: (count) => `Stomp (C) would hit ${f.words(count)} of them`,
      stirs: (time) => `They get up in ${time}`,
      takenAbout:
        'Whoever walks by wakes nobody. A stomp (C) gets whoever lies under the forelegs, and wakes the others. If they get up, walk on (E): the light turns them to dust.',
      pounds: 'Walk (E), or our hooves wake them',
      poundsAbout:
        'They hear from far away when it runs. Then they hang on its legs, until it can only creep. Whoever walks by wakes nobody.',
      night: (time) => `They walk until it is light: ${time}`,
      lastNight: 'They walk until the gate',
      nightAbout:
        'Nothing keeps them in the shade now. A beast that walks (E) leaves them behind. Whoever stands or dawdles gets visitors, and no sleep.',
    },
    sinksIn: (strength) =>
      `Below ${strength} of its strength it breaks through the sand, and haste costs far more than elsewhere.`,
    trapped: {
      ahead: 'Too tired for the way past them',
      inside: 'Too tired to get out again',
      briefly: 'Too tired to get out',
      remedy: ({ inside, still, dark }) => {
        if (!inside) return dark ? 'Slowly (W) it takes less strength.' : 'Rest (Q) before that shade, not in it.';
        return still ? 'Call to arms (M) before they are up.' : 'Slowly (W) it takes less strength. Do not stop.';
      },
    },
    ends: 'It gets up in',
    lasts: 'It lies there.',
    over: {
      text: 'Nobody is thirsty',
      about: 'The water keeps us cool until the border.',
    },
    limit: 'At 100% the beast lies down where it stands.',
    soon: (time) => `At this rate the beast lies down in ${time}.`,
    paces: {
      rest: 'In the shade it cools us. In the sun it does not.',
      slow: 'Spares strength, and the sun has more time.',
      steady: 'The sun takes its share of every step.',
      fast: 'The sand is hard. It runs easily here, and the sun has less time. But whoever lies in the shade hears it.',
    },
    meets: ({ rest, ...halts }) => {
      if (rest > 0) return `Too tired: rest ${f.span(rest)} first`;
      return halts.stops === 0 ? 'Hot, but we get through.' : tooHot(halts);
    },
    meetsAbout: ({ rest, road, ...halts }) =>
      [
        rest > 0 && 'Its strength ends on the way. Rest (Q) on this side of the border: in the sun it is worth little.',
        rest > 0 && halts.stops > 0 && `${tooHot(halts)}.`,
        halts.stops === 0
          ? `${rest > 0 ? 'After that' : 'At a steady walk'} we get through without a stop.`
          : `So often we have to rest between the ribs, at a steady walk. With that the road takes ${f.span(road + halts.ticks)}.`,
      ]
        .filter(Boolean)
        .join('\n'),
  },
  bloom: {
    name: 'Who is in bloom',
    number: (blooms, hold, narrow) => (narrow ? `${blooms}/${hold}` : `${blooms} in bloom, ${hold} can hold`),
    does: 'Whoever is in bloom neither eats nor tires, and works a third faster. But they do not fight, and do not help anybody.',
    holds: (count) =>
      `At the edge of the wood each of us can hold one of them. ${capital(f.words(count))} ${count === 1 ? 'is' : 'are'} fit for it.`,
    caps: ({ growing, ripe, roofs }) => {
      const all = `${capital(some(growing, 'one cap', 'caps'))} on ${f.words(roofs)} roofs`;
      return growing === 0 ? 'Our roofs are clean.' : `${all}${ripe > 0 ? `, ${f.words(ripe)} of them ripe` : ''}.`;
    },
    drives: (causes) =>
      causes.length === 0
        ? ''
        : `What makes more of us happy: ${f.list(causes.map((reason) => tell(reason, 'steady')))}.`,
    next: { calls: (time) => `edge in ${time}`, out: (time) => `out in ${time}` },
    worry: {
      caps: (house) => `A cap is about to burst: ${house}`,
      briefly: 'A cap is about to burst',
      capsRemedy: 'A click on the cap sends whoever is next to it. Cut in time it is a meal.',
    },
    edge: {
      soon: (count, time) => `The wood will call ${count === 1 ? 'one' : f.words(count)} of us: ${time}`,
      calls: (count) =>
        count === 0
          ? 'The wood calls, and we hold on'
          : `${capital(f.words(count))} of us ${count === 1 ? 'wants' : 'want'} to stay`,
      briefly: (edge) => {
        if (!edge || edge.calls) return 'The wood will call us';
        return edge.holds ? 'Good. Keep walking.' : HOLD_AND_WALK;
      },
      remedy: ({ calls, out, tears, loose, holds, lies, drops }) => {
        if (calls) return 'Then hold on (X), and do not stop.';
        if (lies)
          return `It cannot get up yet. ${holds ? 'Feed it (F), and scratch it (S).' : 'Hold on (X), and feed it (F).'}`;
        const tearing = tears === '0:00' ? 'They tear away now.' : `They tear away in ${tears}.`;
        if (!out) return tears ? `Walk (E)! ${tearing}` : 'Walk on (E)!';
        const way = `Out of the wood in ${out}.`;
        if (!holds) return `Hold on (X), and do not stop. ${way}`;
        if (drops) return `Slow down (E), or it drops on the way. ${way}`;
        if (tears) return `We are too slow. ${tearing}`;
        return loose > 0
          ? `Nobody is left to hold ${loose === 1 ? 'the last one' : 'the others'}. ${way}`
          : `Good. Do not stop. ${way}`;
      },
    },
    roof: {
      clean: 'Nothing grows on this roof.',
      sprout: (time) => `Something sprouts on the roof. Ripe in ${time}.`,
      ripe: (time) => `A ripe cap sits on the roof. It bursts in ${time}.`,
      red: (time) => `The cap on the roof trembles. It bursts in ${time}.`,
      hand: (name) => `${name} sees to it.`,
      trim: 'Cut it now',
      trimAbout: (food) =>
        `Sends whoever is next to it, whatever they are doing. A ripe cap is ${f.words(food)} food, and below every third one grow herbs.`,
      grow: 'Let it grow',
      growAbout: 'Nobody cuts anything on this roof. Whoever sleeps here will be in bloom when the next cap bursts.',
      clear: 'Keep it clean',
      clearAbout: 'Free hands cut what grows here again.',
      grows: 'Here it may grow.',
      blooms: (names) => `Then ${f.list(names)} will be in bloom.`,
    },
    person: {
      name: 'In bloom',
      about:
        'Wants for nothing: neither eats nor tires, and works a third faster. Does not fight, and does not help. At the edge of the wood somebody has to hold them.',
      from: {
        cap: 'Breathed the cloud of a cap.',
        road: 'Breathed it down there.',
        host: 'One of the Hosts put an arm around them.',
        table: 'Sat at the table a little longer.',
        nurse: 'Was treated by the sister with the lamp.',
      },
      falls: (time) => `It falls off in ${time}. Then they will be hungry, tired and sad.`,
      held: (name) => `${name} has an arm around them.`,
    },
    spores: (chance) => `Whoever gathers here breathes it: ${chance} come back in bloom.`,
    warns: 'The wood calls',
    warnsBriefly: 'The wood calls',
    ends: 'Out of the wood in',
    lasts: 'The wood calls for as long as we stand here.',
    over: {
      text: 'It falls off',
      about: 'Out here it lasts for less than a minute. Whoever was in bloom will be hungry, tired and sad.',
    },
    limit: 'At the edge the wood calls them all at once.',
    soon: (time) => `The edge calls in ${time}.`,
    paces: {
      rest: 'Our roofs sprout more than twice as fast.',
      slow: 'The wood has more time for us.',
      steady: 'The wood takes its time.',
      fast: 'Out of the wood sooner.',
    },
    meets: ({ amount, hands }) =>
      `${f.number(amount)} ${amount === 1 ? 'roof' : 'roofs'} to keep clean, ${f.number(hands)} free ${hands === 1 ? 'pair of hands' : 'hands'}`,
    meetsAbout: () =>
      'Caps grow on our roofs there. Free hands cut them, and each one is a meal. If one bursts, whoever stands beside it is in bloom: happy, and hard to hold at the edge of the wood.',
  },
  draft: {
    name: 'What the next deep lets pass',
    warns: 'We are too heavy for the next deep',
    warnsBriefly: 'Too heavy for the deep',
    ends: 'We are out of it in',
    lasts: 'One wave comes after the other until we walk on.',
    over: {
      text: 'No more deeps',
      about: 'From here on the water only comes up to the knees of our beast.',
    },
    limit: 'What is above the mark the sea takes.',
    soon: (time) => `We are there in ${time}.`,
    paces: {
      rest: 'The water carries us: strength comes back faster. And the ebb lets more of us pass.',
      slow: 'The ebb has more time for us.',
      steady: 'Every mark rises a little while we walk.',
      fast: 'We are there before the ebb has done much for us.',
    },
    meets: ({ amount, ticks }) =>
      amount === 0 ? 'Light enough for its deeps' : `Deeps: ${f.percent(amount)} too heavy, or wait ${f.span(ticks)}`,
    meetsAbout: ({ amount, ticks }) =>
      amount === 0
        ? 'As we are now we get through dry, most likely.'
        : `As we are now its waves would take a part of our goods. We would have to throw some of them away, or wait ${f.span(ticks)} for the ebb. High decks stay dry.`,
    number: (time, holds, narrow) => (narrow ? `${holds} in ${time}` : `Deep in ${time}, holds ${holds}`),
    inside: (holds, narrow) => (narrow ? holds : `Deep, holds ${holds}`),
    next: { wave: (time) => `wave in ${time}`, out: (time) => `out in ${time}` },
    weighs: (load) => `We weigh ${load} of what the beast carries gladly.`,
    ebb: 'It is ebb tide: every ten seconds each mark lets 2% more of us pass.',
    dry: 'As we are now the waves do not get up to our planks.',
    costs: ({ over, takes, hurt, tears, chokes }) => {
      const costs = [
        takes && `take ${takes}`,
        hurt > 0 && `batter ${f.words(hurt)} ${hurt === 1 ? 'building' : 'buildings'}`,
        tears && `tear off ${tears}`,
        chokes && `cost the beast ${chokes} of its health`,
      ].filter((cost): cost is string => !!cost);
      return `We are ${f.percent(over)} too heavy. The waves would ${f.list(costs)}. What stands on a high deck stays dry.`;
    },
    worry: {
      ahead: ({ over, time }) => `${f.percent(over)} too heavy for the deep: ${time}`,
      inside: ({ wave }) => `A wave comes over us: ${wave}`,
      briefly: (deep) => {
        if (!deep || deep.time) return 'Too heavy for the deep';
        if (!deep.holds) return HOLD_AND_WALK;
        return `Next wave: ${deep.wave}`;
      },
      remedy: ({ time, waits, patient, out, holds, still, lies }) => {
        if (time) {
          if (still) return `The ebb helps us: dry in ${waits}. Or throw something overboard (I).`;
          return patient
            ? `Wait ${waits} (Q), or throw something overboard (I).`
            : `Throw something overboard (I), or wait ${waits} (Q).`;
        }
        if (lies)
          return `It cannot get up yet. ${holds ? 'Throw something overboard (I), and feed it (F).' : 'Hold on (X).'}`;
        if (still) return 'Walk on (E), or one wave follows the other.';
        if (!holds) return `Hold on (X), and do not stop.${out ? ` Out in ${out}.` : ''}`;
        return 'Good. What is too heavy can still go overboard.';
      },
      // The number of the land counts every sack. Here stands the sum, and the houses, because their beds are gone as well.
      costs: ({ time, pieces, hurt, chokes }) => {
        if (!time) return undefined;
        const goods = pieces > 0 && some(pieces, 'one piece of our goods', 'goods');
        const price = [chokes && `${chokes} health`, goods].filter(Boolean).join(' and ') || 'nothing';
        const houses = hurt > 0 ? `, and batter ${some(hurt, 'a house', 'houses')}` : '';
        return `It would cost ${price}${houses}.`;
      },
    },
    swims: {
      worry: (name, time) => `${name} swims, for ${time} at most`,
      briefly: 'Somebody is in the water',
      remedy: ({ wades, lies, rope, holds }) => {
        if (wades && lies) return 'It cannot get up yet. Feed it (F), and then out of the deep (E).';
        if (wades) return 'Out of the deep first (E). Then stop (Q).';
        if (rope) return 'Stop (Q), and they reach the rope.';
        // Nobody mends it with both hands on a pole.
        return holds
          ? 'The rope is broken. Let go (X), so that somebody can mend it.'
          : 'Stop (Q). The rope is broken, but it is being mended.';
      },
    },
    mark: (holds, over) =>
      `The water comes up to our planks there. It lets ${holds} pass, and ${over > 0 ? `we are ${f.percent(over)} too heavy` : 'we are light enough'}.`,
    drifts: {
      name: 'Flotsam',
      about: 'Something drifts by. A boat fetches it if somebody has time.',
    },
    // One line in the middle of a fight.
    basket: (names, count, reach) => {
      const who = count === 1 ? `In a basket: ${names}` : `${capital(f.words(count))} of us in baskets`;
      return `${who}.${reach ? ' Stomp (C)!' : ''}`;
    },
  },
};

/** What of our town makes the noise, and what can be done about it before we go in. */
const against: Partial<Record<LandCause, (count: number) => string>> = {
  drum: () => 'The drum is loud. Take the drummer off it.',
  building: (count) => `${capital(some(count, 'a building site', 'building sites'))}: finish what you have begun.`,
  creaking: (count) =>
    `${capital(some(count, 'a house', 'houses'))} on decks ${count === 1 ? 'creaks' : 'creak'} with every loud step.`,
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
  /** From so much noise on he hears us, once he is in sight. */
  limit: string | null;
  state: MarkState;
  last: boolean;
  empty: boolean;
  /** Who lies there, `null` as long as nobody can tell. */
  sleepers: number | null;
  /** What a deep lets pass, and so much we are too heavy for it. `null` for everything else, and once it is behind us. */
  holds: number | null;
  over: number | null;
}

/** Places on the belt that are no sites. */
export const marks: Record<MarkKind, { name: string; about: (facts: MarkFacts) => string }> = {
  bell: {
    name: 'The Ringer',
    about: ({ limit, state, last, empty }) => {
      if (state === 'over') return 'His watch is over.';
      if (empty) return 'Nobody is left to hear him.';
      if (state === 'active') return 'Every stroke wakes the city. Answer him with the horn (H).';
      const quiet = limit ? `Below ${limit}` : 'If we are quiet';
      return last
        ? `He guards the last street, and here he never sleeps. ${quiet} he has nothing to report. The horn (H) relieves him, once he is close enough to hear it.`
        : `He sleeps standing up. ${quiet} he will not hear us. The horn (H) relieves him, once he is close enough to hear it.`;
    },
  },
  ribs: {
    name: 'The ribs of a colossus',
    about: ({ state, sleepers }) =>
      state === 'over'
        ? 'That shade is behind us.'
        : state === 'active'
          ? 'Shade, but those who lay there are up.'
          : `Shade. ${gauges.heat.sleepers(sleepers)}`,
  },
  deep: {
    name: 'A deep',
    about: ({ holds, over }) =>
      holds === null ? 'That one is behind us.' : gauges.draft.mark(f.percent(holds), over ?? 0),
  },
};
