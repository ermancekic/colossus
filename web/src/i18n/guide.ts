/**
 * What the field guide says. One or two short sentences for each thing and at most
 * one tip, because whoever looks something up wants to play on: `guide.test.ts`
 * counts the letters. Every number that a rule decides comes from the catalogue.
 */
import type { Biome, BuildingKind, Catalog, FoeKind, Good, Job, Weather } from '../generated/types';
import { format as f } from './format';
import { capital } from './lands';

export interface Page {
  readonly name: string;
  readonly text: string;
  readonly tip?: string;
}

/** The chapters in their order. */
export const chapters = {
  basics: 'Basics',
  town: 'Buildings',
  goods: 'Goods',
  people: 'People',
  beast: 'The beast',
  lands: 'Lands',
  foes: 'Foes',
  sky: 'Sky',
};

const basics = ({ gist }: Catalog) => {
  const [stretch, person, building, beast] = gist.points;
  const [two, three] = gist.leaves;
  return {
    goal: {
      name: 'The goal',
      text: `Carry your town to the Sunvale before the Frost catches up. ${capital(f.words(gist.stretches))} stretches lie ahead, about half an hour.`,
      tip: 'The journey is lost when the beast dies, or when nobody is left.',
    },
    time: {
      name: 'Time and view',
      text: 'Stop the time (Space) or choose its speed (1 2 3). Look back and ahead (A D). The mouse wheel changes the distance.',
      tip: 'While the time stands still, you can give every order in peace.',
    },
    gather: {
      name: 'Gathering',
      text: 'Click something by the road, or its token on the belt. With a flag on it a crew climbs down, and comes back up by itself.',
      tip: 'In passing they fetch about half. Walk slowly (W) or rest (Q), and they go again.',
    },
    build: {
      name: 'Building',
      text: 'The back is short. Build side by side, then upward on High Decks. Whoever has no post builds and mends.',
      tip: 'A green place has a good neighbor. Moving something costs nothing but time.',
    },
    weight: {
      name: 'Weight',
      text: 'Everything weighs something, goods and people as well. Keep the beam level, or the beast leans and tires.',
      tip: 'Up to 80% the load hardly matters. Above that every step costs more and more.',
    },
    fight: {
      name: 'Fighting',
      text: 'A horn and a red pennant announce them, about twenty seconds ahead. The number on a blow says how many it would hit now.',
      tip: 'Call to arms (M), and everybody who can leave their work fights.',
    },
    road: {
      name: 'Encounters',
      text: 'Now and then something asks for a decision. Price and chance stand beside each answer, the rest shows later.',
      tip: 'Some of it meets you again, stretches later.',
    },
    points: {
      name: 'Points',
      text: 'Every journey gives points, a lost one as well. Whoever arrives gets far more.',
      tip: `${capital(f.words(Math.round(beast / person)))} people alive are worth as much as a beast in perfect shape.`,
      /** What gives how many. */
      list: [
        ['Each stretch', f.number(stretch)],
        ['Everybody alive', f.number(person)],
        [
          'On arrival',
          `up to ${f.number(beast)} for the beast, ${f.number(building)} for a building, some for stores and lead`,
        ],
        ['Leaves', `two from ${f.number(two)} points, three from ${f.number(three)}`],
      ] as const,
    },
    keys: { name: 'Keys', text: '' },
  } satisfies Record<string, Page & { list?: readonly (readonly [string, string])[] }>;
};

/** What the building cards do not say. Their own words stand above it. */
const town = ({ gist, appetite: [people] }: Catalog): Record<BuildingKind, string> => {
  const feeds = Math.floor((10 * gist.garden) / people);
  return {
    hearth: 'It is dug in: nothing throws it off, and it never burns down.',
    tent: 'No bed, no newcomers. Have one free before you call travelers.',
    house: 'More beds on a short back than Tents, but it wants stone.',
    store: 'Build it early. The next houses pay for it.',
    lift: 'With a second rope twice as many hands reach the same place.',
    garden: `Yields about ${f.number(gist.garden)} food a minute. That feeds ${f.words(feeds)} people, or nearly the beast.`,
    kitchen: 'The more mouths there are, the more it saves.',
    lodge: 'The keepers brush and feed the beast, so you need not do it.',
    drum: 'Loud. In the Fallen City it wakes the sleepers.',
    lookout: 'At a fork it tells what each way yields, at night who is coming.',
    deck: 'Whatever stands up there suffers more in a shake and in a storm.',
    altar: 'There can only be one, and it must touch the hide.',
    guardhouse: 'While you place it, hooks hang where they like to climb up.',
    nest: 'Archers have no shields. Keep guards close to them.',
    ballista: 'It saves its bolts for Butchers, carts, trolls and the Wyrm.',
    kettle: `One of them covers ${f.percent(gist.pitch)} of the back.`,
  };
};

const goods = ({ gist, appetite: [people, beast] }: Catalog): Record<Good | 'people', Page> => ({
  wood: {
    name: 'Wood',
    text: 'For nearly every building, for mending, and to burn the road behind you.',
    tip: `Keep ${f.number(gist.burn[0])} back: that is one fire against the Frost (L).`,
  },
  stone: {
    name: 'Stone',
    text: 'For houses, for weapons, and for what gets improved. Nothing in the stores is heavier.',
    tip: 'Fetch it to build with it, not to keep it.',
  },
  food: {
    name: 'Food',
    text: `Ten people eat about ${f.number(people)} a minute, a walking beast about ${f.number(beast)}. Without it they starve, one after the other.`,
    tip: 'Where grass grows, a resting beast (Q) finds its own.',
  },
  herbs: {
    name: 'Herbs',
    text: 'Keepers heal wounds and the beast with them, calm it, and cure the fever.',
    tip: 'At the first cough one herb is enough. Later it takes three.',
  },
  people: {
    name: 'Travelers',
    text: 'They camp by the road and wave. Click them, and they climb up, if there is a bed for each of them.',
    tip: 'If one of them coughs, the fever comes along.',
  },
});

const people: Record<Job | 'builder' | 'needs' | 'wounded' | 'dead' | 'fever', Page> = {
  builder: {
    name: 'Builder',
    text: 'Whoever has no post. Builds, mends, puts out fires and carries the dead down.',
    tip: 'Always leave a few of them, or nothing gets finished.',
  },
  gatherer: {
    name: 'Gatherer',
    text: 'Climbs down the rope and brings home what you have marked.',
    tip: 'If the beast gets too far ahead, they stay behind for good. The horn (H) calls them.',
  },
  gardener: {
    name: 'Gardener',
    text: 'Grows food, whatever the road yields.',
    tip: 'Nothing grows in the cold, in the heat or in flying sand.',
  },
  cook: {
    name: 'Cook',
    text: 'Makes warm meals out of less food. They heal, and lift the spirit.',
    tip: 'The pot stays warm for a minute without them.',
  },
  keeper: {
    name: 'Keeper',
    text: 'Brushes, feeds and heals the beast, and dresses the wounds of the others.',
    tip: 'Once the beast is entirely red, they no longer dare to come near it.',
  },
  drummer: {
    name: 'Drummer',
    text: 'Keeps the beat: the beast tires less, and whoever is called to arms strikes twice as fast.',
    tip: 'Stays at the drum in a fight, and nobody can hit them there.',
  },
  scout: {
    name: 'Scout',
    text: 'Sees far ahead and tells the gatherers where to run.',
    tip: 'In the dark only a scout can tell who is coming.',
  },
  guard: {
    name: 'Guard',
    text: 'Walks along the back and meets whoever climbs up, with spear and shield.',
    tip: 'The shield stops two blows out of three.',
  },
  bowman: {
    name: 'Archer',
    text: 'Shoots at climbers first, then at whoever shoots from below.',
    tip: 'Hits less at night, and only half as often in fog.',
  },
  needs: {
    name: 'What we need',
    text: 'Food, a bed, warmth and good company. Whoever is tired or sad works more slowly.',
    tip: 'Whoever has no spirit left climbs down and walks away.',
  },
  wounded: {
    name: 'The wounded',
    text: 'Badly hurt they lie down. A bed heals them slowly, a keeper with a herb at once.',
    tip: 'They heal faster in a House, and a warm meal helps as well.',
  },
  dead: {
    name: 'The dead',
    text: 'Builders carry them down and leave a cairn with a light. Every name is written in the book.',
    tip: 'If nobody does it within a minute, the crows come and the spirit sinks.',
  },
  fever: {
    name: 'The Gray Fever',
    text: 'It goes from one to the next, and nobody gets well alone. It takes herbs, or a friend beside the bed.',
    tip: 'A yellow rag on a Tent or a House keeps the sick apart.',
  },
};

const beast = ({ gist, deeds }: Catalog) => {
  const [stomp, toss, roar, shake] = gist.blows.map((ticks) => `Ready again after ${f.duration(ticks)}.`);
  return {
    mood: {
      name: 'Mood',
      text: 'Follows from everything else. A bad mood turns into anger, and then it shakes itself, houses and all.',
      tip: 'Scratch it (S), feed it (F), and grant its wishes.',
    },
    fed: {
      name: 'Fed',
      text: `Falls with time, haste and load. By hand (F) it gets up to ${f.number(gist.portion)} food at once.`,
      tip: 'When it is nearly starving, it loses health.',
    },
    strength: {
      name: 'Strength',
      text: 'Every step costs some, more of it uphill, in a hurry and under a heavy load. Rest (Q) brings it back.',
      tip: 'With none left it lies down for half a minute, whatever you say.',
    },
    health: {
      name: 'Health',
      text: 'Hunger, exhaustion, blows, cold and too much load eat it away. It comes back slowly, faster with herbs.',
      tip: 'When it is gone, so is the beast.',
    },
    wishes: {
      name: 'Wishes',
      text: 'Now and then it wants something, and waits half a minute for it. It thanks you with mood and strength.',
      tip: 'What it asks for stands beside its picture, with a bar for its patience.',
    },
    pace: {
      name: 'Pace',
      text: 'Steady (E) keeps you ahead of the Frost. Slowly (W) the gatherers keep up. In a hurry (R) its strength lasts for a minute.',
      tip: 'Haste is for getting away. Over a whole stretch it gains nothing.',
    },
    brace: {
      name: 'Hold on!',
      text: 'Everybody holds on (X). A shake or a gust then does a third of the harm, and no wave takes anybody.',
      tip: 'All work stops meanwhile.',
    },
    stomp: {
      name: 'Stomp',
      text: `Both forelegs come down on whoever is there (C). ${stomp}`,
      tip: 'Even when it is worn out and lies down it can kick, half as hard.',
    },
    toss: {
      name: 'Toss',
      text: `The horns fling away up to four of those in front of it (V). ${toss}`,
      tip: 'Hits the Wyrm six times as hard while it rears back.',
    },
    roar: {
      name: 'Roar',
      text: `Crows flee, and everybody else down there freezes for a moment (T). ${roar}`,
      tip: 'It also tears the fog open.',
    },
    shake: {
      name: 'Shake off',
      text: `Many climbers lose their hold, and some of those between the houses as well (G). ${shake}`,
      tip: 'Hold on (X) first, or your own houses pay for it.',
    },
    red: {
      name: 'The Red Way',
      text: 'With a Blood Altar the beast helps at once and pays later. It grows stronger, redder, and greedy for more.',
      tip: 'The redder it is, the more of them come, and in the end it takes what it wants.',
    },
    /** The three deeds, in the order of their price. */
    deeds: [
      ['Let blood', `${f.number(gist.blood[0])} food for ${f.percent(gist.blood[1])} of its health.`],
      ['Goad', `${f.duration(deeds.goad_ticks)} of haste, however tired it is.`],
      ['A life', 'Calm, warmth or healing. And somebody who is missing.'],
    ] as const,
  };
};

const landTips: Record<Biome | 'valley', Page> = {
  meadow: {
    name: 'Meadowlands',
    text: 'Long, flat and mild. Everything grows here, only stone is rare. When the beast rests, it grazes.',
    tip: 'A good place to build up the town. But the Frost walks on.',
  },
  highland: {
    name: 'High Fells',
    text: 'Short and steep, full of stone and herbs, with little to eat. Every step costs the beast more.',
    tip: 'Come with a rested beast, and with food in the stores.',
  },
  ruins: {
    name: 'Fallen City',
    text: 'Everybody here has been asleep for three hundred years. Hooves, hammers and drums wake them bit by bit.',
    tip: 'Stand still (Q) when it gets too loud. If they are up, hold on (X) as well.',
  },
  desert: {
    name: 'Dune Sea',
    text: 'The sun wears everybody down. Shade lies only between the old ribs, and somebody may be lying in it already.',
    tip: 'Rest where nobody lies. If they get up, walk on (E) into the light.',
  },
  fungal: {
    name: 'Sporewood',
    text: 'Caps grow on your own roofs. Cut in time they are a meal, forgotten they burst and make people blissfully happy.',
    tip: 'At its edge the wood calls the happy ones. Hold on (X), and do not stop.',
  },
  sea: {
    name: 'Shallow Sea',
    text: 'The water carries part of the load. But each deep lets only so much of it pass, and the waves take the rest.',
    tip: 'Throw something overboard (I), or wait for the ebb (Q) before the mark.',
  },
  valley: {
    name: 'Sunvale',
    text: 'The one warm valley. Whoever gets here is safe for a winter.',
    tip: 'In spring you can travel on with everybody and everything. The road gets harder.',
  },
};

const foes: Record<FoeKind, Page> = {
  hound: {
    name: 'Pale Hound',
    text: 'Packs that run before the Frost and hunt whoever is on the road. Blood draws them.',
    tip: 'Call everybody home (H), and stomp (C) when they are at the forelegs.',
  },
  reaver: {
    name: 'Reaver',
    text: 'Throws a hook and climbs up. Between the houses he kills, steals and lays fires.',
    tip: 'Shake them off (G) while they hang on the ropes.',
  },
  archer: {
    name: 'Archer',
    text: 'Stays below, at a distance, and shoots at people.',
    tip: 'Hurry (R), and they fall behind and hit nothing.',
  },
  butcher: {
    name: 'Butcher',
    text: 'A giant with a cleaver who hacks at the legs of the beast.',
    tip: 'It takes two stomps (C) to bring him down.',
  },
  cart: {
    name: 'War cart',
    text: 'Shoots harpoons on chains. Each one that holds makes the beast slower.',
    tip: 'Free hands knock them off. Haste (R) tears them.',
  },
  crow: {
    name: 'Gore crow',
    text: 'Swarms that steal food and go for the eyes.',
    tip: 'One roar (T), and all of them are gone.',
  },
  troll: {
    name: 'Crag troll',
    text: 'Lives by the road and throws boulders at whatever is high and wide.',
    tip: 'Toss it (V), or hurry past (R). It also takes food for peace.',
  },
  wyrm: {
    name: 'Carrion Wyrm',
    text: 'Once on every journey it breaks out of the road and lets nobody pass. It strikes at the neck and swallows people.',
    tip: 'Toss (V) while it rears back, stomp (C) when it dives. Its blood drives back the Frost.',
  },
  hushed: {
    name: 'The Hushed',
    text: 'Blind, in their nightgowns. They go to whatever is loudest, and each group is larger than the last.',
    tip: 'Do not fight. Stand still (Q), hold on (X), and they lose you.',
  },
  ringer: {
    name: 'The Ringer',
    text: 'The last night watchman. He strikes nobody, but every stroke of his bell wakes the city.',
    tip: 'Pass him quietly, or blow the horn (H) close to him: he takes you for his relief.',
  },
  dry: {
    name: 'The Dry',
    text: 'They rested in the shade and stayed a day too long. They climb up to drink what you have.',
    tip: 'The light turns them to dust. At night nothing does.',
  },
  host: {
    name: 'The Hosts',
    text: 'They are so glad to see you. They sit down beside somebody, and soon that one is in bloom as well.',
    tip: 'Strike them while they are below. If one dies up here, it bursts.',
  },
  heron: {
    name: 'Heron',
    text: 'Robbers on stilts as high as masts. Their hooks fish for whatever stands highest, people as well.',
    tip: 'Stomp (C) in the water: the wave breaks their stilts.',
  },
  old_heron: {
    name: 'The Old Heron',
    text: 'Leads the others. Whoever she catches sits in the basket on her back.',
    tip: 'Two waves (C) break her stilts, and the basket spills.',
  },
};

const sky = ({ gist }: Catalog): Record<Weather | 'day' | 'circle' | 'frost' | 'burn', Page> => ({
  day: {
    name: 'Day and night',
    text: 'In the dark nobody sees far, everybody hits less, and those who attack are only torches.',
    tip: 'Rest at night: sleep is worth more then, and without any the beast tires faster the next day.',
  },
  circle: {
    name: 'The evening circle',
    text: 'If the beast stands still in the evening and nothing threatens, everybody sits down by the fire.',
    tip: 'It lifts the spirit and ends the mourning.',
  },
  rain: {
    name: 'Rain',
    text: 'Puts out fires and waters the gardens. Wet ropes are slow.',
    tip: 'A burning road throws the Frost back only half as far.',
  },
  storm: {
    name: 'Storm',
    text: 'Gusts tear at High Decks, and at whoever hangs on a rope.',
    tip: 'Hold on (X) when the flags stand straight. A roof on the back suffers nothing.',
  },
  fog: {
    name: 'Fog',
    text: 'Nobody sees far, everybody misses, and the beast feels its way.',
    tip: 'Nobody finds you either. There is no better time to rest (Q).',
  },
  sandstorm: {
    name: 'Sandstorm',
    text: 'Hides the sun, stops the gardens, and scours whoever is on the ground.',
    tip: 'Call them home (H) before it is here.',
  },
  frost: {
    name: 'The Frost',
    text: 'It never sleeps, and it gets faster. The time below the belt says how far behind it is.',
    tip: 'Once it has the tail, the beast freezes from behind. Haste (R) still gets you out.',
  },
  burn: {
    name: 'Burning the road',
    text: `${f.number(gist.burn[0])} wood throw the Frost back by ${f.clock(gist.burn[1])} (L). Hounds turn back, and whoever comes on foot has to wait.`,
    tip: 'Each further fire on a journey costs more wood.',
  },
});

export const guide = {
  title: 'Field guide',
  chapters,
  pages: (catalog: Catalog) => ({
    basics: basics(catalog),
    town: town(catalog),
    goods: goods(catalog),
    people,
    beast: beast(catalog),
    lands: landTips,
    foes,
    sky: sky(catalog),
  }),
  back: 'Back',
  /** On the card of whatever is chosen. */
  lookUp: 'Look it up (F1)',
  /** What stands before the names of other pages. */
  rows: {
    neighbors: 'Good neighbors',
    against: 'Made for',
    better: 'Improved',
    crew: 'Works there',
    works: 'Works at',
    found: 'By the road',
    also: 'Also from',
    yields: 'What there is',
    weather: 'Weather',
    waits: 'Foes',
    where: 'Where',
    helps: 'What helps',
    see: 'See also',
  },
  /** Beside the picture, a few words for each. */
  facts: {
    weight: (weight: number) => `weighs ${f.number(weight)}`,
    wide: (places: number) => `${f.number(places)} wide`,
    beds: (count: number) => `${f.number(count)} beds`,
    bedEach: 'a bed for each',
    room: (count: number) => `room for ${f.number(count)}`,
    each: (weight: number) => `weighs ${f.number(weight)} each`,
    hand: (count: number) => `${f.number(count)} in one load`,
    place: (least: number, most: number) => `${f.number(least)} to ${f.number(most)} in one place`,
    camp: (least: number, most: number) => `${f.number(least)} to ${f.number(most)} in one camp`,
    time: (least: number, most: number) => `${f.clock(least)} to ${f.clock(most)} long`,
    flat: 'flat',
    steep: (least: number, most: number) =>
      least > 0 ? `${f.percent(least)} to ${f.percent(most)} more tiring` : `up to ${f.percent(most)} more tiring`,
    grass: (share: number) => (share >= 1_000 ? 'grass to graze' : share > 0 ? 'a little grass' : 'no grass'),
    health: (count: number) => `${f.number(count)} health`,
    camps: (chance: number) =>
      chance >= 1_000
        ? 'always travelers'
        : chance > 500
          ? 'often travelers'
          : chance > 0
            ? 'some travelers'
            : 'no travelers',
    from: (stretch: number) => (stretch > 1 ? `from stretch ${f.number(stretch)} on` : 'from the start'),
    loot: 'leaves loot',
  },
  /** Beside a link: how much it brings. */
  minute: (count: number) => `about ${f.number(count)} a minute`,
  atOnce: (count: number) => `${f.number(count)} at once`,
  beside: (house: string) => `beside a ${house}`,
  slain: 'What the slain leave',
  /** Improved: its name, and what is better about it. */
  better: (name: string, effect: string) => `${name}: ${effect}`,
  /** How much of a good there is, 0 to 3, surely and with luck. */
  plenty: (least: number, most: number): string => {
    const words = ['none', 'little', 'some', 'a lot'];
    return least === most ? words[most]! : `${words[least]} to ${words[most]}`;
  },
  arrows: 'Arrows',
  /** Whatever can be done with one. */
  keys: {
    pause: 'Stop the time',
    speed: 'Its speed, or an answer',
    pace: 'Rest, slow, steady, hurry',
    look: 'Look back and ahead',
    care: 'Feed, scratch',
    horn: 'Horn: everybody home',
    brace: 'Hold on!',
    blows: 'Stomp, toss, roar, shake off',
    arms: 'To arms!',
    burn: 'Burn the road',
    build: 'Build',
    lists: 'Stores, people, what has happened',
    walk: 'Place a building, turn these pages',
    back: 'Back, or the menu',
    guide: 'This guide, open at what is chosen',
    sound: 'Sound on or off',
    screen: 'Full screen',
  },
};
