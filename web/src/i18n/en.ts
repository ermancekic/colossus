/** Every word of the game, except for the encounters. */
import type {
  AlertCode,
  Biome,
  Boon,
  BuildingKind,
  BuildingSpec,
  DeedFacts,
  Doing,
  Event,
  FoeCount,
  FoeKind,
  Good,
  Job,
  Loss,
  MoodCause,
  OutcomeKind,
  Pace,
  Reject,
  SiteKind,
  Thought,
  Trouble,
  Wish,
} from '../generated/types';
import type { SaveError } from '../save';
import { format as f, type Goods } from './format';

/** `count` with the matching word: 1 bed, 2 beds. */
const many = (count: number, one: string, more: string) => `${f.number(count)} ${count === 1 ? one : more}`;

const goods: Record<Good, string> = { wood: 'wood', stone: 'stone', food: 'food', herbs: 'herbs' };

const buildings: Record<BuildingKind, string> = {
  hearth: 'Hearth',
  tent: 'Tent',
  house: 'House',
  store: 'Storehouse',
  lift: 'Rope Lift',
  garden: 'Moss Garden',
  kitchen: 'Cookhouse',
  lodge: 'Keepers’ Lodge',
  drum: 'Drum Tower',
  lookout: 'Lookout',
  deck: 'High Deck',
  altar: 'Blood Altar',
  guardhouse: 'Guardhouse',
  nest: 'Archers’ Nest',
  ballista: 'Ballista',
  kettle: 'Pitch Kettle',
};

const named = (list: readonly { kind: BuildingKind }[]) => f.counted(list.map((e) => buildings[e.kind]));
const people = (count: number) => many(count, 'person', 'people');

const foes: Record<FoeKind, readonly [one: string, more: string]> = {
  hound: ['Pale Hound', 'Pale Hounds'],
  reaver: ['Reaver', 'Reavers'],
  archer: ['Reaver archer', 'Reaver archers'],
  butcher: ['Butcher', 'Butchers'],
  cart: ['war cart', 'war carts'],
  crow: ['gore crow', 'gore crows'],
  troll: ['crag troll', 'crag trolls'],
  wyrm: ['Carrion Wyrm', 'Carrion Wyrms'],
};

const party = (list: readonly FoeCount[]) => f.list(list.map(({ kind, count }) => many(count, ...foes[kind])));

const biomes: Record<Biome, string> = { meadow: 'Meadowlands', highland: 'High Fells' };

const losses: Record<Loss, (names: string, several: boolean, beast: string) => string> = {
  shaken: (names, several) => `${names} ${several ? 'were' : 'was'} thrown off, and nobody saw where.`,
  left_behind: (names) => `${names} could not keep up. The road has them now.`,
  starved: (names) => `${names} starved.`,
  frozen: (names) => `${names} froze to death.`,
  gave_up: (names) => `${names} lost heart and walked away.`,
  fell: (names) => `${names} fell.`,
  offered: (names) => `${names} knelt at the altar and did not get up.`,
  devoured: (names, _, beast) => `${beast} turned its head and took ${names}.`,
  torn: (names) => `The hounds got ${names}.`,
  slain: (names, several) => `${names} ${several ? 'were' : 'was'} cut down.`,
  shot: (names, several) => `${names} died with ${several ? 'arrows' : 'an arrow'} in the chest.`,
  crushed: (names, several) => `${names} ${several ? 'were' : 'was'} crushed by a boulder.`,
  burnt: (names) => `${names} burned.`,
  pecked: (names, several) => `${names} ${several ? 'were' : 'was'} pecked to death.`,
  swallowed: (names, several) => `${names} ${several ? 'were' : 'was'} taken by the wyrm.`,
  given: (names) => `${names} climbed down to the Marrow Clan and did not look back.`,
  turned: (names) => `${names} went over to the Marrow Clan.`,
  fever: (names) => `${names} died of the fever.`,
};

/** One text for all events of the same kind that came close together. */
type EventTexts = {
  [K in Event['ev']]: (events: readonly Extract<Event, { ev: K }>[], beast: string) => string;
};

const events: EventTexts = {
  pace_changed: ([e], beast) =>
    ({
      rest: `${beast} is told to rest.`,
      slow: `${beast} walks slowly.`,
      steady: `${beast} walks steadily.`,
      fast: `${beast} hurries.`,
    })[e!.pace],
  beast_decides: ([e], beast) =>
    ({
      walking: `${beast} walks on.`,
      resting: `${beast} rests.`,
      grazing: `${beast} stops to graze. It did not ask.`,
      exhausted: `${beast} is worn out and lies down.`,
      bristling: `${beast} bristles.`,
      shaking: `${beast} shakes itself.`,
      dead: `${beast} does not get up again.`,
    })[e!.motion],
  fed: (list, beast) => `${beast} eats ${f.number(list.reduce((sum, e) => sum + e.food, 0))} food.`,
  petted: (_, beast) => `${beast} rumbles.`,
  healed: (_, beast) => `The herbs did ${beast} good.`,
  wish_made: ([e], beast) =>
    ({
      rest: `${beast} wants to rest.`,
      snack: `${beast} wants something to eat.`,
      scratch: `${beast} wants a scratch.`,
    })[e!.wish],
  wish_granted: (_, beast) => `${beast} got what it wanted. It will remember.`,
  wish_ignored: (_, beast) => `${beast} waited in vain. It will remember.`,
  restless: (_, beast) => `${beast} is growing angry.`,
  bristles: (_, beast) => `${beast} bristles.`,
  shake_averted: (_, beast) => `${beast} has calmed down.`,
  shake_begins: (_, beast) => `${beast} shakes itself.`,
  shake_ends: ([e]) => {
    const lost = [e!.buildings > 0 && many(e!.buildings, 'building', 'buildings'), e!.people > 0 && people(e!.people)];
    const words = lost.filter((part) => part !== false);
    return words.length ? `Thrown off the back: ${f.list(words)}.` : 'It is over. Everything held.';
  },
  horn: () => 'The horn calls everyone home.',
  delivered: (list) => {
    const sums = new Map<Good, number>();
    for (const e of list) sums.set(e.good, (sums.get(e.good) ?? 0) + e.amount);
    return `Brought in: ${f.list([...sums].map(([good, amount]) => `${f.number(amount)} ${goods[good]}`))}.`;
  },
  stores_full: () => 'The stores are full. The rest stays by the road.',
  site_empty: () => 'Nothing left to gather there.',
  building_placed: (list) => `Work begins: ${named(list)}.`,
  building_done: (list) => `Finished: ${named(list)}.`,
  building_damaged: (list) => `Damaged: ${named(list)}.`,
  building_repaired: (list) => `Mended: ${named(list)}.`,
  building_lost: (list) => `Lost: ${named(list)}.`,
  joined: (list) => {
    const names = list.flatMap((e) => e.names);
    return `${f.list(names)} ${names.length > 1 ? 'climb' : 'climbs'} up and ${names.length > 1 ? 'stay' : 'stays'}.`;
  },
  turned_away: (list) =>
    `${people(list.reduce((sum, e) => sum + e.count, 0))} asked for a place. There was no bed. They watched us go.`,
  falling_behind: (list) =>
    `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'are' : 'is'} falling behind. Slow down.`,
  caught_up: (list) => `${f.list(list.map((e) => e.name))} made it back to the rope.`,
  person_lost: (list, beast) => losses[list[0]!.loss](f.list(list.map((e) => e.name)), list.length > 1, beast),
  fork_ahead: () => 'The road forks ahead.',
  fork_taken: ([e], beast) =>
    e!.by_beast ? `${beast} chose the ${biomes[e!.biome]}.` : `The road leads into the ${biomes[e!.biome]}.`,
  leg_begins: ([e]) => `Stretch ${e!.leg + 1}: the ${biomes[e!.biome]}.`,
  frost_near: () => 'The Frost is close. Breath turns white.',
  frost_here: () => 'The Frost has caught us.',
  frost_gone: () => 'The Frost falls behind.',
  ended: ([e], beast) =>
    ({
      arrived: 'The Sunvale.',
      beast_died: `${beast} is dead.`,
      abandoned: 'Nobody is left.',
      arrived_red: 'The Sunvale. The birds have stopped.',
    })[e!.kind],
  bled: (list) => `We filled every pot we have: ${f.number(list.reduce((sum, e) => sum + e.food, 0))} food.`,
  goaded: (_, beast) => `${beast} screams and runs.`,
  offering_begins: ([e]) => `${e!.name} is walking to the altar.`,
  offering_broken: ([e]) => `${e!.name} did not get to the altar. Not today.`,
  offering_made: ([e], beast) =>
    ({
      calm: `${beast} is calm. Nothing will anger it for a while.`,
      warmth: 'The Frost draws back, as if it had been paid.',
      flesh: `${beast} has eaten. Its wounds are closing.`,
    })[e!.boon],
  red_rises: ([e], beast) =>
    [
      '',
      `The blood will not come out of ${beast}’s fur. The Pale Hounds can smell it.`,
      `${beast} has turned crimson. It leaves the berries and looks at us.`,
      `This is not ${beast} anymore. This is the Red Colossus, and it will want lives.`,
    ][e!.stage]!,
  red_falls: ([e], beast) =>
    [
      `The red is gone from ${beast}’s fur.`,
      `${beast} is less red. It takes berries from our hands again.`,
      `${beast} has stopped counting us.`,
      '',
    ][e!.stage]!,
  hounds_coming: ([e]) => `Howling behind us. ${many(e!.count, 'hound', 'hounds')}.`,
  hounds_gone: ([e]) => (e!.crushed ? 'The hounds have had enough.' : 'The hounds turn back.'),
  hound_crushed: (list) => `${many(list.length, 'hound', 'hounds')} under the hooves.`,
  bitten: (list) => `Bitten: ${f.list([...new Set(list.map((e) => e.name))])}.`,
  stomped: (list, beast) => {
    const crushed = list.reduce((sum, e) => sum + e.crushed, 0);
    return crushed ? `${beast} stomps. ${many(crushed, 'hound', 'hounds')} less.` : `${beast} stomps.`;
  },
  demands_life: (_, beast) => `${beast} wants a life.`,
  devoured: ([e], beast) => `${beast} turned its head and took ${e!.name}.`,
  raid_coming: ([e]) => `${e!.ahead ? 'Something waits on the road' : 'Horns behind us'}: ${party(e!.foes)}.`,
  raid_begins: ([e]) => `They are here: ${party(e!.foes)}.`,
  foes_flee: () => 'They lose heart and run.',
  raid_ends: ([e]) => {
    if (e!.killed) return `It is over. We lost ${people(e!.killed)}.`;
    return e!.slain ? 'It is over, and all of us still stand.' : 'It is over. They are gone.';
  },
  foes_slain: (list) => `Slain: ${party(list)}.`,
  loot_won: (list) => {
    const sum = list[0]!.goods.map((_, i) => list.reduce((all, e) => all + e.goods[i]!, 0)) as Goods;
    return `Taken from the dead: ${f.goods(sum, goods)}.`;
  },
  robbed: (list) => {
    const sums = new Map<Good, number>();
    for (const e of list) sums.set(e.good, (sums.get(e.good) ?? 0) + e.amount);
    return `Stolen: ${f.list([...sums].map(([good, amount]) => `${f.number(amount)} ${goods[good]}`))}.`;
  },
  wounded: (list) => `${f.list([...new Set(list.map((e) => e.name))])} ${list.length > 1 ? 'are' : 'is'} wounded.`,
  tended: (list) => `The keepers have tended ${f.list([...new Set(list.map((e) => e.name))])}.`,
  beast_struck: (_, beast) => `${beast} is bleeding.`,
  tossed: (list, beast) => {
    const hits = list.reduce((sum, e) => sum + e.hits, 0);
    return hits ? `${beast} tosses its horns and hits ${f.number(hits)}.` : `${beast} tosses its horns at nothing.`;
  },
  roared: ([e], beast) => (e!.scared ? `${beast} roars. They freeze.` : `${beast} roars.`),
  harpooned: ([e], beast) => `A harpoon holds ${beast}. ${many(e!.chains, 'chain drags', 'chains drag')} at it.`,
  chain_cut: ([e]) => (e!.left ? 'A chain is cut.' : 'The last chain is cut.'),
  boulder_hits: () => 'A boulder hits the town.',
  pitch_poured: ([e]) => `Burning pitch pours down on ${f.number(e!.hits)}.`,
  troll_fed: () => 'The troll sits down and eats.',
  arms_taken: ([e]) => (e!.on ? 'To arms!' : 'The rakes are rakes again.'),
  fire_breaks_out: (list) => `Fire: ${named(list)}.`,
  fire_out: (list) => `The fire is out: ${named(list)}.`,
  burnt_down: (list) => `Burned down: ${named(list)}.`,
  buried: (list) => `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'rest' : 'rests'} by the road.`,
  unburied: (list) =>
    `${f.list(list.map((e) => e.name))} still ${list.length > 1 ? 'lie' : 'lies'} there. The crows have noticed.`,
  encounter_ahead: () => 'Something waits by the wayside.',
  encounter_opens: () => 'It is close enough to decide.',
  encounter_begins: (_, beast) => `${beast} stands. Our people climb down.`,
  encounter_ends: ([e]) => {
    const won = f.goods(e!.goods.map((amount) => Math.max(amount, 0)) as Goods, goods);
    return [won && `Won by the wayside: ${won}.`, e!.joined.length && `On their way up: ${f.list(e!.joined)}.`]
      .filter(Boolean)
      .join(' ');
  },
  aftermath: ([e], beast) =>
    ({
      spy_strikes: `${f.list(e!.names)} lets down a rope for the Marrow Clan.`,
      deserters_turn: `The deserters turn on us: ${f.list(e!.names)}.`,
      deserters_prove: `${f.list(e!.names)} fought for us. Nobody calls them deserters any more.`,
      captive_returns: `${f.list(e!.names)} is with the attackers and knows the way up.`,
      fever_breaks_out: `The medicine carried the fever. It has ${f.list(e!.names)}.`,
      giants_answer: 'Far away the giants answer the horn. The attackers run.',
      forge_hot: 'The forge is hot. The guards have better blades.',
      calf_hurt: 'The calf is bleeding. It needs help.',
      calf_dies: `The calf is dead. ${beast} calls for it.`,
      calf_falls_behind: `The calf cannot keep up with ${beast}.`,
      calf_lost: 'The calf is gone. Nobody hears it any more.',
      calf_parts: 'The calf has found the track of its mother. It looks back once.',
    })[e!.what],
};

export interface AlertFacts {
  beast: string;
  /** Which way the beast leans: 1 to the front, -1 to the back. */
  lean: number;
  person: string | null;
}

export const t = {
  format: f,

  goods,
  buildings,
  biomes,

  sites: {
    grove: 'Grove',
    berries: 'Berries',
    rock: 'Rock',
    herbs: 'Healing herbs',
    travellers: 'Travellers',
  } satisfies Record<SiteKind, string>,

  jobs: {
    gatherer: { plural: 'Gatherers', task: 'Gatherer' },
    gardener: { plural: 'Gardeners', task: 'Gardener' },
    cook: { plural: 'Cooks', task: 'Cook' },
    keeper: { plural: 'Keepers', task: 'Keeper' },
    drummer: { plural: 'Drummers', task: 'Drummer' },
    scout: { plural: 'Scouts', task: 'Scout' },
    guard: { plural: 'Guards', task: 'Guard' },
    bowman: { plural: 'Bowmen', task: 'Bowman' },
  } satisfies Record<Job, { plural: string; task: string }>,
  noJob: 'Free hand: builds and mends',

  effects: {
    hearth: () => 'Food, warmth and company.',
    tent: (b) => `${many(b.beds, 'bed', 'beds')}. Light and quick to put up.`,
    house: (b) => `${many(b.beds, 'bed', 'beds')} under a solid roof. Heavy.`,
    store: (b) => `Room for ${f.number(b.storage)} more goods. Grows heavier with every sack.`,
    lift: (b) => `${f.number(b.slots)} gatherers climb down here.`,
    garden: (b) => `${f.number(b.slots)} gardeners grow food, wherever we are.`,
    kitchen: () => 'Warm meals last longer and lift the spirit.',
    lodge: (b) => `${f.number(b.slots)} keepers feed, heal and calm the beast.`,
    drum: () => 'The beat spares the strength of the beast.',
    lookout: () => 'Sees sites and roads earlier, and what they hold.',
    deck: () => 'Carries a second level. The space below stays free.',
    altar: () => 'The beast is alive, so there is blood in it. Helps at once. Costs later.',
    guardhouse: (b) => `${f.number(b.slots)} guards patrol the back and meet whoever climbs up.`,
    nest: (b) => `${f.number(b.slots)} archers shoot what is in reach. Further from a High Deck.`,
    ballista: () => 'One guard, one heavy bolt at a time, for the big ones.',
    kettle: () => 'One guard pours burning pitch on whoever climbs up below.',
  } satisfies Record<BuildingKind, (b: BuildingSpec) => string>,

  pace: { rest: 'Rest', slow: 'Slow', steady: 'Steady', fast: 'Hurry' } satisfies Record<Pace, string>,
  paceEffect: {
    rest: 'Strength comes back. So does the Frost.',
    slow: 'Spares strength. Gatherers can keep up.',
    steady: 'The pace it was born to.',
    fast: 'Burns strength. Whoever is on the ground may stay there.',
  } satisfies Record<Pace, string>,

  motion: {
    walking: 'walking',
    resting: 'resting',
    grazing: 'grazing',
    exhausted: 'worn out',
    bristling: 'bristling',
    shaking: 'shaking itself',
    dead: 'dead',
  },

  beast: {
    satiety: 'Fed',
    stamina: 'Strength',
    health: 'Health',
    mood: 'Mood',
    anger: 'Anger',
    moods: ['Furious', 'Grumpy', 'Uneasy', 'Content', 'Happy'],
    about: {
      satiety: 'Falls with time, pace and load. Feed it, or let it graze while it rests in the Meadowlands.',
      stamina: 'Falls while it walks, faster in a hurry, uphill or leaning. Rest brings it back.',
      health: 'Hunger, exhaustion, too much load and cold eat it away. At zero the beast dies.',
      mood: 'Follows from everything else. At the very bottom it grows angry and shakes off what it carries.',
    },
    reasons: 'What weighs on its mood',
    noReasons: 'Nothing worth telling.',
    feed: 'Feed',
    pet: 'Scratch',
    brace: 'Hold on!',
    release: 'Let go',
    feedAbout: 'Up to 12 food from the stores.',
    petAbout: 'Behind the ear. Calms it and lifts its mood.',
    braceAbout: 'Everyone holds on. Shaking does far less harm, but all work stops.',
    waits: (time: string) => `Ready again in ${time}.`,
    details: (name: string) => `Look at ${name}`,
  },

  causes: {
    fed: ['is well fed', 'is hungry'],
    rested: ['is well rested', 'is tired'],
    balance: ['carries evenly', 'is loaded unevenly'],
    load: ['carries light', 'carries too much'],
    pace: ['likes the pace', 'is driven too hard'],
    soothed: ['was scratched', 'feels forgotten'],
    cold: ['is warm', 'is cold'],
    pain: ['is without pain', 'is in pain'],
    memory: ['remembers a kindness', 'bears a grudge'],
    cruelty: ['has forgiven us', 'remembers what we did'],
  } satisfies Record<MoodCause, [string, string]>,

  wishes: {
    rest: 'Wants a rest',
    snack: 'Wants a treat',
    scratch: 'Wants a scratch',
  } satisfies Record<Wish, string>,

  red: {
    name: 'How red the beast is',
    stages: ['A little blood', 'Stained', 'Crimson', 'The Red Colossus'],
    about: [
      'It washes out with time, if the beast is fed, rested and scratched.',
      'The Pale Hounds follow the smell. The people work faster, because they are afraid.',
      'Faster than ever. It does not care for berries anymore. It wants meat.',
      'Cold and weariness hardly touch it. It wants lives, and it keeps count.',
    ],
    feedAbout: 'It wants meat. What we have does it little good.',
  },

  deeds: {
    bleed: 'Let blood',
    goad: 'Goad',
    offer: 'Offer a life',
    bleedGives: (food: number) => `${f.number(food)} food at once`,
    bleedTakes: (health: number) => `${f.percent(health)} of its health, and a trail of blood on the road`,
    goadGives: (speed: number, ticks: number) =>
      `${f.percent(speed - 1000)} faster for ${f.duration(ticks)}, however tired it is`,
    goadTakes: (health: number) => `${f.percent(health)} of its health, and some of its trust`,
    offerGives: 'calm, warmth or flesh, whatever we ask for',
    offerTakes: 'one of us',
  },

  offering: {
    title: 'A life for the beast',
    who: 'Choose somebody',
    what: 'What for',
    boons: { calm: 'Calm', warmth: 'Warmth', flesh: 'Flesh' } satisfies Record<Boon, string>,
    effects: {
      calm: (facts, beast) => `${beast} forgets its anger. Nothing brings it back for ${f.duration(facts.calm_ticks)}.`,
      warmth: (facts) => `The Frost falls back ${f.number(facts.warmth)} paces.`,
      flesh: (facts, beast) => `${beast} eats. ${f.percent(facts.flesh)} of its health and hunger are mended.`,
    } satisfies Record<Boon, (facts: DeedFacts, beast: string) => string>,
    freeHand: 'Free hand',
    nobody: 'Nobody',
    choose: (name: string) => `Send for ${name}`,
    /** What somebody does who has just been told. */
    lastLook: [
      'Folds the blanket first. It was borrowed.',
      'Asks whether it will be quick.',
      'Says nothing and ties both shoes.',
      'Laughs, because it has to be a joke.',
      'Wants to know who will feed the fire on Thursdays.',
      'Had already heard it from the others.',
      'Looks at everybody, one after the other. Everybody looks at the ground.',
    ],
    price: (trade: string, boon: string) => `${trade}. For ${boon.toLowerCase()}.`,
    no: (name: string) => `No. Stay, ${name}.`,
    yes: 'To the altar',
  },

  demand: {
    title: (beast: string) => `${beast} wants a life!`,
    until: 'Until it takes one',
    noAltar: 'There is no altar. It will choose for itself.',
    onTheWay: (name: string) => `${name} is walking to the altar. It waits.`,
  },

  load: {
    balance: 'Balance',
    load: 'Load',
    front: (percent: string) => `${percent} front`,
    back: (percent: string) => `${percent} back`,
    even: 'even',
    about: 'Too much weight at the neck or the tail makes the beast lean. That costs pace, strength and mood.',
    weight: (weight: number, comfort: number) => `${f.number(weight)} of the ${f.number(comfort)} it carries gladly`,
  },

  stores: {
    title: 'Stores',
    space: 'Storage space',
    short: 'Space',
    perMinute: (amount: string) => `${amount}/min`,
    weighs: (weight: number) => `weighs ${f.number(weight)}`,
    discard: (amount: number, good: Good) => `Throw ${f.number(amount)} ${goods[good]} overboard`,
    reserve: 'Keep food back for the people',
    reserveAbout: 'The keepers feed the beast only from what is above this.',
  },

  people: {
    title: 'People',
    count: people,
    beds: (count: number) => many(count, 'bed', 'beds'),
    idle: (count: number) => `${f.number(count)} without a task`,
    free: (count: number) => `${f.number(count)} free`,
    onGround: (count: number) => `${f.number(count)} on the ground`,
    spirit: 'Spirit',
    fed: 'Fed',
    rest: 'Rested',
    carrying: (amount: number, good: Good) => `carrying ${f.number(amount)} ${goods[good]}`,
    home: 'Sleeps here',
    workplace: 'Works here',
  },

  doing: {
    idle: 'looking around',
    walk: 'on the way',
    run: 'running',
    climb: 'climbing',
    gather: 'gathering',
    work: 'at work',
    build: 'building',
    sleep: 'asleep',
    eat: 'eating',
    sit: 'by the fire',
    hold_on: 'holding on',
    fall: 'falling',
    wave: 'waving',
    cheer: 'cheering',
    kneel: 'kneeling',
    fight: 'fighting',
    limp: 'limping',
    down: 'lying wounded',
    mourn: 'mourning',
    bear: 'carrying the dead',
  } satisfies Record<Doing, string>,

  thoughts: {
    none: 'Needs nothing.',
    hungry: 'Hungry.',
    tired: 'Tired.',
    cold: 'Cold.',
    homeless: 'Would give a lot for a bed.',
    afraid: 'Afraid.',
    grieving: 'Grieving.',
    happy: 'Happy.',
    wounded: 'Wounded.',
    armed: 'Ready to fight.',
  } satisfies Record<Thought, string>,

  building: {
    weight: (weight: number) => `Weighs ${f.number(weight)}`,
    condition: 'Condition',
    progress: 'Progress',
    workers: 'Working here',
    nobody: 'Nobody yet',
    more: 'More people',
    fewer: 'Fewer people',
    sleepers: 'Sleeping here',
    stored: 'Holds',
    move: 'Move',
    moveAbout: 'Costs nothing but time.',
    demolish: 'Take down',
    refund: (refund: string) => (refund ? `Gives back ${refund}` : 'Gives nothing back'),
    sure: 'Really take down',
    running: 'All is well here',
  },

  troubles: {
    unfinished: 'Not finished yet',
    damaged: 'Damaged. Needs wood and hands',
    no_workers: 'Stands still: nobody works here',
    no_food: 'Stands still: no food left',
    no_herbs: 'Stands still: no herbs left',
    stores_full: 'Stands still: the stores are full',
    too_cold: 'Stands still: too cold',
    bracing: 'Stands still: everyone is holding on',
    afraid: 'Stands still: the keepers do not dare to go near it',
  } satisfies Record<Trouble, string>,

  site: {
    left: (amount: number, max: number, good: Good) => `${f.number(amount)} of ${f.number(max)} ${goods[good]}`,
    waiting: (count: number) => many(count, 'person waits', 'people wait'),
    ahead: (time: string) => `Reaches us in ${time}`,
    leaves: (time: string) => `In reach for another ${time}`,
    stays: 'In reach for as long as we rest',
    gone: 'Out of reach',
    tooFar: 'Still too far away',
    crew: 'Down there',
    nobody: 'Nobody',
    mark: 'Send a crew',
    unmark: 'Leave it',
    invite: 'Take them in',
    uninvite: 'Leave them',
    marked: 'marked',
  },

  belt: {
    title: 'The way ahead',
    frostGains: (time: string) => `Frost in ${time}`,
    frostHolds: 'The Frost keeps its distance',
    frostHere: 'The Frost is here',
    frostAbout: (distance: number) => `The Frost is ${f.number(distance)} paces behind us.`,
    legs: (leg: number, legs: number) => `Stretch ${f.number(leg)} of ${f.number(legs)}`,
    goal: (time: string) => `About ${time} to the Sunvale`,
    goalResting: 'The Sunvale lies at the end of the road',
    fork: (time: string) => `Fork in ${time}`,
    forkResting: 'The road forks here',
  },

  fork: {
    title: 'Which way?',
    arrives: (time: string) => `Fork in ${time}`,
    prefers: (beast: string) => `${beast}’s choice`,
    lengths: { short: 'shorter', long: 'longer', same: 'equally long' },
    strain: (percent: string) => (percent ? `steep, ${percent}%` : 'flat'),
    yields: ['nothing', 'little', 'some', 'plenty'],
    unknown: 'A lookout would see more.',
    travellers: 'Travellers',
    chosen: 'Chosen',
    undecided: (beast: string) => `If nobody decides, ${beast} will.`,
    fold: 'Fold up',
    unfold: 'Look at the fork',
  },

  build: {
    open: 'Build',
    title: 'What do you want to build?',
    groups: { live: 'To live', fight: 'To fight' },
    weighs: (weight: number) => `Weighs ${f.number(weight)}`,
    missing: (missing: string) => `Missing: ${missing}`,
    choose: 'Find a spot on the back.',
    fits: 'It fits here.',
    place: 'Build here',
    placeMoved: 'Move here',
    cancel: 'Cancel',
    keys: 'Arrow keys move it, Enter builds, Esc cancels.',
  },

  rejects: (reject: Reject): string => {
    switch (reject.why) {
      case 'game_over':
        return 'The journey is over.';
      case 'unknown_id':
        return 'That is gone.';
      case 'not_enough':
        return `Missing: ${f.goods(reject.missing, goods)}.`;
      case 'occupied':
        return 'Something stands here already.';
      case 'out_of_bounds':
        return 'The back ends here.';
      case 'needs_deck':
        return 'Up here it needs a finished High Deck below.';
      case 'cannot_remove':
        return 'This has to stay.';
      case 'already_there':
        return 'One is enough for any town.';
      case 'out_of_reach':
        return 'Out of reach.';
      case 'no_lift':
        return 'That needs a Rope Lift.';
      case 'no_beds':
        return 'There is no free bed.';
      case 'no_hands':
        return 'Everyone has a task already.';
      case 'not_yet':
        return `Ready again in ${f.duration(reject.ticks)}.`;
      case 'no_fork':
        return 'There is no fork in sight.';
      case 'no_effect':
        return 'That would change nothing.';
      case 'no_altar':
        return 'That needs a Blood Altar.';
      case 'nobody_to_offer':
        return 'There is nobody left to give.';
      case 'beast_unwilling':
        return 'The beast does not listen right now.';
      case 'nothing_asked':
        return 'Nothing by the wayside waits for an answer.';
    }
  },

  events,

  alerts: {
    beast_hungry: ({ beast }) => `${beast} is hungry`,
    beast_tired: ({ beast }) => `${beast} is worn out`,
    beast_hurt: ({ beast }) => `${beast} is unwell`,
    beast_angry: ({ beast }) => `${beast} is angry`,
    leaning: ({ lean }) => (lean > 0 ? 'Too heavy at the front' : 'Too heavy at the back'),
    overloaded: () => 'Too much load',
    food_low: () => 'Food is running low',
    people_hungry: () => 'People are starving',
    no_beds: () => 'Not enough beds',
    stores_full: () => 'The stores are full',
    frost_near: () => 'The Frost is close',
    falling_behind: ({ person }) => `${person ?? 'Somebody'} is falling behind`,
    fork_soon: () => 'Fork ahead',
    no_builders: () => 'Nobody left to build',
    hounds: () => 'Pale Hounds are here',
    demand: ({ beast }) => `${beast} wants a life`,
    attack: () => 'We are under attack',
    fire: () => 'Fire!',
    chained: ({ beast }) => `${beast} is chained`,
    wounded: ({ person }) => `${person ?? 'Somebody'} lies wounded`,
    unburied: () => 'The dead lie unburied',
  } satisfies Record<AlertCode, (facts: AlertFacts) => string>,

  remedies: {
    beast_hungry: 'Feed it (F) or rest in the Meadowlands (Q).',
    beast_tired: 'Let it rest (Q) or walk slowly (W).',
    beast_hurt: 'It needs food, rest and less load. Keepers heal it with herbs.',
    beast_angry: 'Scratch it (S), feed it (F), and mend what troubles it.',
    leaning: 'Move something heavy, or build on the lighter side.',
    overloaded: 'Throw goods overboard or take something down.',
    food_low: 'Send gatherers to berries or build a Moss Garden.',
    people_hungry: 'There is no food left. Look for berries by the road.',
    no_beds: 'Build a Tent or a House.',
    stores_full: 'Build a Storehouse or use something up.',
    frost_near: 'Walk faster and do not rest.',
    falling_behind: 'Slow down (W) or stop (Q).',
    fork_soon: 'Choose a way, or the beast will.',
    no_builders: 'Everyone has a fixed task. Take somebody off it.',
    hounds: 'Call everyone home with the horn (H). Stomp (C) when the pack is under the forelegs.',
    demand: 'Offer a life at the altar, or it takes one.',
    attack: 'Call everyone back, take up arms, and let the beast strike.',
    fire: 'Free hands put it out. Wood in the stores feeds it.',
    chained: 'Free hands cut the chains. A Ballista stops the cart.',
    wounded: 'Beds heal slowly, keepers with herbs quickly.',
    unburied: 'Free hands carry the dead to a Rope Lift.',
  } satisfies Record<AlertCode, string>,

  bristling: {
    title: (beast: string) => `${beast} is about to shake!`,
    left: (time: string) => `${time} left`,
    calmAbout: 'Scratching and feeding lower its anger. Enough of it, and nothing happens.',
    holding: 'Everyone is holding on.',
  },

  hints: {
    site: {
      title: 'Something lies ahead',
      text: 'Click the wooden token on the belt above, or the place itself. Gatherers climb down and bring back what is there.',
    },
    fork: {
      title: 'The road forks',
      text: 'Compare the two ways and choose. If nobody decides, the beast goes where it likes.',
    },
    tilt: {
      title: 'The load is uneven',
      text: 'The balance is at the bottom, in the middle. Build on the lighter side or move something heavy.',
    },
    hunger: {
      title: 'The beast is hungry',
      text: 'Press F to feed it from the stores. It eats what the people eat. At rest in the Meadowlands it grazes by itself.',
    },
    wish: {
      title: 'The beast wants something',
      text: 'Grant it while it is shown at the top left. It remembers for a while.',
    },
    behind: {
      title: 'Somebody cannot keep up',
      text: 'Whoever is on the ground has to catch up with the beast. Slow down (W) or stop (Q) and everyone will make it.',
    },
  },
  understood: 'Got it',

  time: {
    pause: 'Pause',
    paused: 'Paused',
    speed: (speed: number) => `${f.number(speed)}× speed`,
    elapsed: (time: string) => `${time} on the way`,
    menu: 'Menu',
  },
  horn: 'Blow the horn',
  hornAbout: 'Calls everyone on the ground home at once.',
  nobodyDown: 'Nobody is on the ground.',

  common: {
    close: 'Close',
    messages: 'Messages',
    space: 'Space',
  },

  loading: 'The beast is waking up …',
  loadingFailed: 'The game could not start. The browser has to allow WebGL 2 and WebAssembly.',

  opening: {
    title: 'The Migration of',
    line: 'Autumn is over. The Sunvale is eight stretches away, and the Frost has our scent.',
    skip: 'Any key to begin',
  },
  legTitle: (biome: Biome) => `The ${biomes[biome]}`,

  title: {
    continue: 'Continue',
    continueAbout: (beast: string, leg: number, count: number) =>
      `${beast}, stretch ${f.number(leg)}, ${people(count)}`,
    newJourney: 'New journey',
    saves: 'Saved journeys',
    settings: 'Settings',
    guide: 'Short guide',
  },

  newJourney: {
    title: 'New journey',
    name: 'What is your beast called?',
    suggestions: 'Suggestions',
    seed: 'Seed',
    seedAbout: 'The same seed gives the same world. Leave it empty for a new one.',
    start: 'Set out',
    waits: (beast: string) => `${beast} is waiting for you.`,
    nameless: 'It still needs a name.',
  },

  menu: {
    title: 'Paused',
    resume: 'Keep playing',
    save: 'Save',
    load: 'Load',
    toTitle: 'Title screen',
    toTitleAbout: 'Your journey is saved first.',
  },

  saves: {
    title: 'Saved journeys',
    empty: 'Nothing saved yet.',
    auto: 'Saved automatically',
    nameNew: 'Name for the new save',
    saveNew: 'Save as new',
    load: 'Load',
    rename: 'Rename',
    renameDone: 'Keep this name',
    export: 'Save as file',
    import: 'Open a file',
    remove: 'Delete',
    removeSure: 'Really delete',
    about: (beast: string, leg: number, count: number) => `${beast}, stretch ${f.number(leg)}, ${people(count)}`,
    ended: {
      arrived: 'arrived',
      beast_died: 'beast died',
      abandoned: 'abandoned',
      arrived_red: 'arrived, red',
    } satisfies Record<OutcomeKind, string>,
    saved: (name: string) => `Saved: ${name}`,
    imported: (name: string) => `Added: ${name}`,
    errors: {
      unreadable: 'This file is not a save or is damaged.',
      too_new: 'This save comes from a newer version of the game.',
      missing: 'This save no longer exists.',
      storage_full: 'The browser has no room left. Delete an old save.',
      storage_blocked: 'The browser does not allow saving here, for example in a private window.',
    } satisfies Record<SaveError, string>,
  },

  settings: {
    title: 'Settings',
    motion: 'Motion',
    motions: { system: 'Same as system', full: 'Full motion', calm: 'Less motion' },
    motionAbout: 'Less motion: no swaying, no shaking picture, no fades.',
    zoom: 'Distance to the beast',
    zooms: { far: 'Further away', fit: 'Normal', near: 'Closer' },
    hints: 'Hints',
    hintsAgain: 'Show them again',
    hintsReset: 'All hints will appear again.',
  },

  guide: {
    title: 'Short guide',
    parts: [
      ['The goal', 'Bring your beast to the Sunvale before the Frost catches up. Eight stretches lie ahead.'],
      [
        'Gathering',
        'Click places by the road. Gatherers climb down at the Rope Lift. Whoever is on the ground has to catch up again, so do not speed up.',
      ],
      [
        'Building',
        'Everything weighs something. Spread it evenly, or the beast leans and tires. Full stores weigh more than empty ones.',
      ],
      [
        'The beast',
        'It needs food, rest and a kind hand. The top left tells what troubles it. When it is angry, it shakes itself and throws buildings off.',
      ],
      ['New people', 'Travellers by the road join you if there are free beds.'],
    ],
    keysTitle: 'Keys',
    keys: {
      pause: 'Pause',
      speed: 'Game speed',
      pace: 'Rest, slow, steady, hurry',
      horn: 'Horn',
      feed: 'Feed',
      pet: 'Scratch',
      brace: 'Hold on!',
      build: 'Build',
      walk: 'Buildings one by one',
      people: 'People',
      stores: 'Stores',
      back: 'Back or menu',
      guide: 'This guide',
    },
    arrows: 'Arrows',
  },

  end: {
    headline: {
      arrived: 'The Sunvale',
      beast_died: (beast: string) => `Farewell, ${beast}`,
      abandoned: 'The back is empty',
      arrived_red: 'The Red Colossus',
    },
    arrived: [
      (beast: string, count: number) =>
        `With the last of its strength, ${beast} carried ${people(count)} into the valley.`,
      (beast: string, count: number) =>
        `${people(count)} climb down into the sun, and ${beast} lies down in the grass.`,
      (beast: string, count: number) =>
        `${people(count)} dance in the orchards, and ${beast} rumbles until the apples fall.`,
    ],
    beastDied: (beast: string) => `${beast} died on the way. The people go on, on foot, and tell its story.`,
    abandoned: (beast: string) => `Nobody is left. ${beast} walks on alone.`,
    arrivedRed: (beast: string, count: number) =>
      `${people(count)} climb down and do not look back. What stands in the Sunvale is no longer ${beast}.`,
    leaves: (count: number) => `${f.number(count)} of 3 leaves`,
    score: (score: number) => `${f.number(score)} points`,
    facts: {
      time: 'On the way',
      distance: 'Distance',
      people: 'People at the end',
      joined: 'Joined',
      peopleLost: 'People lost',
      built: 'Built',
      buildingsLost: 'Buildings lost',
      gathered: 'Gathered',
      shakes: 'Times shaken',
      averted: 'Times calmed',
      wishes: 'Wishes granted',
      eaten: 'Eaten by the beast',
    },
    steps: (units: number) => `${f.number(units)} paces`,
    travelOn: 'Travel on',
    travelOnAbout: 'The road goes on for as long as you like.',
    again: 'New journey',
    home: 'Title screen',
  },
};
