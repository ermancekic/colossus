import type { Biome, BuildingKind, BuildingSpec, Good, Loss, Reject } from '../generated/types';
import type { AlertFacts, EventTexts, Texts } from './index';
import { formats } from './format';

const f = formats('en');

const many = (count: number, one: string, more: string) => `${f.number(count)} ${count === 1 ? one : more}`;

const goods: Record<Good, string> = { wood: 'wood', stone: 'stone', food: 'food', herbs: 'herbs' };

const buildings: Record<BuildingKind, string> = {
  hearth: 'Hearth',
  tent: 'Tent',
  house: 'House',
  store: 'Storehouse',
  lift: 'Rope lift',
  garden: 'Moss garden',
  kitchen: 'Kitchen',
  lodge: 'Keepers’ hut',
  drum: 'Drum tower',
  lookout: 'Lookout',
  deck: 'High deck',
  altar: 'Blood Altar',
};

const named = (list: readonly { kind: BuildingKind }[]) => f.counted(list.map((e) => buildings[e.kind].toLowerCase()));
const people = (count: number) => many(count, 'person', 'people');

const biomes: Record<Biome, string> = { meadow: 'Meadows', highland: 'Highlands' };

const losses: Record<Loss, (names: string, several: boolean) => string> = {
  shaken: (names, several) => `${names} ${several ? 'were' : 'was'} thrown off and ${several ? 'are' : 'is'} gone.`,
  left_behind: (names, several) => `${names} ${several ? 'were' : 'was'} left behind.`,
  starved: (names) => `${names} starved.`,
  frozen: (names) => `${names} froze to death.`,
  gave_up: (names) => `${names} lost heart and left.`,
  fell: (names) => `${names} fell to the ground.`,
  offered: (names, several) => `${names} ${several ? 'were' : 'was'} given to the beast at the altar.`,
  devoured: (names, several) => `${names} ${several ? 'were' : 'was'} devoured.`,
  torn: (names, several) => `${names} ${several ? 'were' : 'was'} torn apart by the Pale Hounds.`,
};

const events: EventTexts = {
  pace_changed: ([e], beast) =>
    ({
      rest: `${beast} is told to rest.`,
      slow: `${beast} walks slowly.`,
      steady: `${beast} walks at a steady pace.`,
      fast: `${beast} hurries on.`,
    })[e!.pace],
  beast_decides: ([e], beast) =>
    ({
      walking: `${beast} walks on.`,
      resting: `${beast} rests.`,
      grazing: `${beast} stops to eat grass.`,
      exhausted: `${beast} is worn out and lies down.`,
      bristling: `${beast} bristles.`,
      shaking: `${beast} shakes itself.`,
      dead: `${beast} does not get up again.`,
    })[e!.motion],
  fed: (list, beast) => `${beast} eats ${f.number(list.reduce((sum, e) => sum + e.food, 0))} food.`,
  petted: (_, beast) => `${beast} rumbles happily.`,
  healed: (_, beast) => `Herbs have helped ${beast}.`,
  wish_made: ([e], beast) =>
    ({
      rest: `${beast} would like to rest.`,
      snack: `${beast} would like a treat.`,
      scratch: `${beast} would like a scratch.`,
    })[e!.wish],
  wish_granted: (_, beast) => `${beast} is happy that you granted the wish.`,
  wish_ignored: (_, beast) => `${beast} is disappointed. The wish was not granted.`,
  restless: (_, beast) => `${beast} is getting angry.`,
  bristles: (_, beast) => `${beast} bristles and is about to shake.`,
  shake_averted: (_, beast) => `${beast} has calmed down.`,
  shake_begins: (_, beast) => `${beast} shakes itself.`,
  shake_ends: ([e]) => {
    const lost = [e!.buildings > 0 && many(e!.buildings, 'building', 'buildings'), e!.people > 0 && people(e!.people)];
    const words = lost.filter((part) => part !== false);
    return words.length ? `Fallen off the back: ${f.list(words)}.` : 'Everything stayed in place.';
  },
  horn: () => 'The horn calls everyone back.',
  delivered: (list) => {
    const sums = new Map<Good, number>();
    for (const e of list) sums.set(e.good, (sums.get(e.good) ?? 0) + e.amount);
    return `Stored: ${f.list([...sums].map(([good, amount]) => `${f.number(amount)} ${goods[good]}`))}.`;
  },
  stores_full: () => 'The stores are full. Nothing more fits in.',
  site_empty: () => 'The site is empty.',
  building_placed: (list) => `Building site: ${named(list)}.`,
  building_done: (list) => `Finished: ${named(list)}.`,
  building_damaged: (list) => `Damaged: ${named(list)}.`,
  building_repaired: (list) => `Repaired: ${named(list)}.`,
  building_lost: (list) => `Lost: ${named(list)}.`,
  joined: (list) => {
    const names = list.flatMap((e) => e.names);
    return `${f.list(names)} ${names.length > 1 ? 'join' : 'joins'} the journey.`;
  },
  turned_away: (list) =>
    `${people(list.reduce((sum, e) => sum + e.count, 0))} by the wayside wanted to join, but no bed was free.`,
  falling_behind: (list) =>
    `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'are' : 'is'} falling behind. Slow down.`,
  caught_up: (list) => `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'have' : 'has'} caught up.`,
  person_lost: (list) => losses[list[0]!.loss](f.list(list.map((e) => e.name)), list.length > 1),
  fork_ahead: () => 'The path forks soon.',
  fork_taken: ([e], beast) =>
    e!.by_beast ? `${beast} chose the way: ${biomes[e!.biome]}.` : `You take the way through the ${biomes[e!.biome]}.`,
  leg_begins: ([e]) => `Stretch ${e!.leg + 1} begins: ${biomes[e!.biome]}.`,
  frost_near: () => 'The frost is close. It is getting cold.',
  frost_here: () => 'The frost has caught up with you.',
  frost_gone: () => 'The frost falls behind. It is getting warmer.',
  ended: ([e], beast) =>
    ({
      arrived: 'You have reached the Sun Valley.',
      beast_died: `${beast} has died.`,
      abandoned: 'Nobody is left.',
      arrived_red: 'You have reached the Sunvale. It has gone very quiet.',
    })[e!.kind],
  bled: (list, beast) => `You let ${beast}’s blood: ${f.number(list.reduce((sum, e) => sum + e.food, 0))} food.`,
  goaded: (_, beast) => `${beast} is driven on.`,
  offering_begins: ([e]) => `${e!.name} walks to the altar.`,
  offering_broken: ([e]) => `${e!.name} never reached the altar.`,
  offering_made: ([e], beast) =>
    ({
      calm: `${beast} is calm. For a long while nothing will anger it.`,
      warmth: 'The Frost draws back.',
      flesh: `${beast} has eaten. Its wounds close.`,
    })[e!.boon],
  red_rises: ([e], beast) =>
    [
      '',
      `${beast} is stained. Its blood draws the Pale Hounds.`,
      `${beast} has turned crimson. It no longer cares for berries.`,
      `${beast} is the Red Colossus now. It will ask for lives.`,
    ][e!.stage]!,
  red_falls: ([e], beast) =>
    [
      `The red has left ${beast}’s fur.`,
      `${beast} is less red. It eats from your hand again.`,
      `${beast} no longer asks for lives.`,
      '',
    ][e!.stage]!,
  hounds_coming: () => 'Howling from behind. The Pale Hounds are coming.',
  hounds_gone: ([e]) => (e!.crushed ? 'The hounds have had enough and flee.' : 'The hounds turn back.'),
  hound_crushed: (list) => `${many(list.length, 'hound', 'hounds')} crushed under the hooves.`,
  bitten: (list) => `A hound has bitten ${f.list([...new Set(list.map((e) => e.name))])}.`,
  stomped: (list, beast) => {
    const crushed = list.reduce((sum, e) => sum + e.crushed, 0);
    return crushed ? `${beast} stomps and crushes ${many(crushed, 'hound', 'hounds')}.` : `${beast} stomps.`;
  },
  demands_life: (_, beast) => `${beast} wants a life. Give one, or it takes one.`,
  devoured: ([e], beast) => `${beast} turns its head and takes ${e!.name}.`,
};

export const en: Texts = {
  language: 'English',
  format: f,

  goods,
  buildings,
  biomes,

  sites: { grove: 'Grove', berries: 'Berries', rock: 'Rock', herbs: 'Healing herbs', travellers: 'Travellers' },

  jobs: {
    gatherer: { plural: 'gatherers', task: 'gathers' },
    gardener: { plural: 'gardeners', task: 'gardens' },
    cook: { plural: 'cooks', task: 'cooks' },
    keeper: { plural: 'keepers', task: 'looks after the beast' },
    drummer: { plural: 'drummers', task: 'drums' },
    scout: { plural: 'scouts', task: 'keeps a lookout' },
  },
  noJob: 'builds and helps',

  effects: {
    hearth: () => 'Everyone eats and sits together here.',
    tent: (b: BuildingSpec) => `${many(b.beds, 'bed', 'beds')}. Light and quick to build.`,
    house: (b: BuildingSpec) => `${many(b.beds, 'bed', 'beds')} under a solid roof.`,
    store: (b: BuildingSpec) => `Room for ${f.number(b.storage)} more goods.`,
    lift: (b: BuildingSpec) => `${f.number(b.slots)} gatherers climb down here.`,
    garden: (b: BuildingSpec) => `${f.number(b.slots)} gardeners grow food wherever you are.`,
    kitchen: () => 'Warm meals keep people full for longer.',
    lodge: (b: BuildingSpec) => `${f.number(b.slots)} keepers feed, heal and calm the beast.`,
    drum: () => 'The beat spares the strength of the beast.',
    lookout: () => 'Shows sites and paths earlier and in more detail.',
    deck: () => 'Carries a second level. The space below stays free.',
    altar: () => 'Here you let blood, goad the beast or offer a life. Each helps at once and costs later.',
  },

  pace: { rest: 'Rest', slow: 'Slow', steady: 'Steady', fast: 'Fast' },
  paceEffect: {
    rest: 'Restores strength while the frost gains on you.',
    slow: 'Spares strength, good for gatherers.',
    steady: 'The usual pace.',
    fast: 'Costs a lot of strength. People on the ground are easily left behind.',
  },

  motion: {
    walking: 'walks',
    resting: 'rests',
    grazing: 'eats grass',
    exhausted: 'lies down, worn out',
    bristling: 'bristles',
    shaking: 'shakes itself',
    dead: 'has died',
  },

  beast: {
    satiety: 'Food',
    stamina: 'Strength',
    health: 'Health',
    mood: 'Mood',
    anger: 'Anger',
    short: { satiety: 'Fed', stamina: 'Power', health: 'Health' },
    moods: ['Furious', 'Grumpy', 'Uneasy', 'Content', 'Happy'],
    about: {
      satiety: 'Drops with time, speed and load. Feed it or rest in the meadows.',
      stamina: 'Drops while walking, faster when hurrying, climbing or leaning. Rest restores it.',
      health: 'Suffers from hunger, exhaustion, too much load and cold.',
      mood: 'Follows from everything else. At the very bottom it gets angry and shakes itself.',
    },
    reasons: 'What makes its mood',
    noReasons: 'Nothing special.',
    feed: 'Feed',
    pet: 'Scratch',
    brace: 'Hold on',
    release: 'Let go',
    feedAbout: 'Gives food from the stores.',
    petAbout: 'Calms it and lifts its mood.',
    braceAbout: 'Everyone holds on. Shaking does far less harm, but all work stops.',
    waits: (time) => `Ready again in ${time}.`,
    details: (name) => `Look at ${name}`,
  },

  causes: {
    fed: ['is well fed', 'is hungry'],
    rested: ['is well rested', 'is tired'],
    balance: ['carries an even load', 'is loaded unevenly'],
    load: ['carries a light load', 'carries too much'],
    pace: ['likes the pace', 'is going too fast'],
    soothed: ['got a scratch', 'misses attention'],
    cold: ['is warm', 'is freezing'],
    pain: ['feels healthy', 'is in pain'],
    memory: ['is still pleased', 'still bears a grudge'],
    cruelty: ['has forgiven you', 'remembers what you did'],
  },

  wishes: { rest: 'Wish: a rest', snack: 'Wish: a treat', scratch: 'Wish: a scratch' },

  load: {
    balance: 'Balance',
    load: 'Load',
    front: (percent) => `${percent} front`,
    back: (percent) => `${percent} back`,
    even: 'right in the middle',
    about: 'Too much weight at the front or back makes the beast lean: that costs speed, strength and mood.',
    weight: (weight, comfort) => `${f.number(weight)} of the ${f.number(comfort)} it can carry well`,
  },

  stores: {
    title: 'Stores',
    space: 'Storage space',
    short: 'Space',
    perMinute: (amount) => `${amount}/min`,
    weighs: (weight) => `weighs ${f.number(weight)}`,
    discard: (amount, good) => `Throw ${f.number(amount)} ${goods[good]} overboard`,
    reserve: 'Keep food back for the people',
    reserveAbout: 'Keepers only feed the beast with what is above this.',
  },

  people: {
    title: 'People',
    count: people,
    beds: (count) => many(count, 'bed', 'beds'),
    idle: (count) => `${f.number(count)} without a task`,
    free: (count) => `${f.number(count)} free`,
    onGround: (count) => `${f.number(count)} on the ground`,
    spirit: 'Spirit',
    fed: 'Fed',
    rest: 'Rested',
    carrying: (amount, good) => `carries ${f.number(amount)} ${goods[good]}`,
    home: 'Sleeps here',
    workplace: 'Works here',
  },

  doing: {
    idle: 'looks around',
    walk: 'is on the way',
    run: 'runs',
    climb: 'climbs',
    gather: 'gathers',
    work: 'works',
    build: 'builds',
    sleep: 'sleeps',
    eat: 'eats',
    sit: 'sits by the fire',
    hold_on: 'holds on tight',
    fall: 'falls',
    wave: 'waves',
    cheer: 'cheers',
    kneel: 'kneels at the altar',
  },

  thoughts: {
    none: 'Needs nothing.',
    hungry: 'Is hungry.',
    tired: 'Is tired.',
    cold: 'Is cold.',
    homeless: 'Wishes for a bed.',
    afraid: 'Is afraid.',
    grieving: 'Is grieving.',
    happy: 'Is happy.',
  },

  building: {
    weight: (weight) => `Weighs ${f.number(weight)}`,
    condition: 'Condition',
    progress: 'Progress',
    workers: 'Working here',
    nobody: 'Nobody yet',
    more: 'More people',
    fewer: 'Fewer people',
    sleepers: 'Sleeping here',
    stored: 'Holds',
    move: 'Move',
    moveAbout: 'Costs nothing, but takes a while.',
    demolish: 'Take down',
    refund: (refund) => (refund ? `You get back: ${refund}` : 'Gives nothing back'),
    sure: 'Really take down',
    running: 'Running',
  },

  troubles: {
    unfinished: 'Still being built',
    damaged: 'Damaged, needs wood',
    no_workers: 'Stands still: nobody works here',
    no_food: 'Stands still: no food left',
    no_herbs: 'Stands still: no herbs left',
    stores_full: 'Stands still: the stores are full',
    too_cold: 'Stands still: it is too cold',
    bracing: 'Stands still: everyone is holding on',
    afraid: 'Stands still: the keepers do not dare go near it',
  },

  site: {
    left: (amount, max, good) => `${f.number(amount)} of ${f.number(max)} ${goods[good]}`,
    waiting: (count) => many(count, 'person is waiting', 'people are waiting'),
    ahead: (time) => `Reaches you in ${time}`,
    leaves: (time) => `In reach for another ${time}`,
    stays: 'Stays in reach as long as you rest',
    gone: 'Out of reach',
    tooFar: 'Still too far away',
    crew: 'Down there',
    nobody: 'Nobody',
    mark: 'Send a crew',
    unmark: 'Stop gathering',
    invite: 'Invite them',
    uninvite: 'Do not invite them',
    marked: 'marked',
  },

  belt: {
    title: 'The way ahead',
    frostGains: (time) => `Frost in ${time}`,
    frostHolds: 'Frost keeps its distance',
    frostHere: 'The frost is here',
    frostAbout: (distance) => `The frost is ${f.number(distance)} paces behind you.`,
    legs: (leg, legs) => `Stretch ${f.number(leg)} of ${f.number(legs)}`,
    goal: (time) => `About ${time} to the Sun Valley`,
    goalResting: 'The Sun Valley waits at the end of the path',
    fork: (time) => `Fork in ${time}`,
    forkResting: 'The path forks here',
  },

  fork: {
    title: 'Which way?',
    arrives: (time) => `Fork in ${time}`,
    prefers: (beast) => `${beast}’s choice`,
    lengths: { short: 'shorter', long: 'longer', same: 'equally long' },
    strain: (percent) => (percent ? `steep, ${percent}%` : 'flat'),
    yields: ['nothing', 'little', 'some', 'plenty'],
    unknown: 'A lookout would tell you more.',
    travellers: 'Travellers',
    chosen: 'Chosen',
    undecided: (beast) => `Without your choice, ${beast} decides.`,
    fold: 'Fold up',
    unfold: 'Look at the fork',
  },

  build: {
    open: 'Build',
    title: 'What would you like to build?',
    weighs: (weight) => `Weighs ${f.number(weight)}`,
    missing: (missing) => `Missing: ${missing}`,
    choose: 'Look for a spot on the back.',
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
        return 'That is no longer there.';
      case 'not_enough':
        return `Missing: ${f.goods(reject.missing, goods)}.`;
      case 'occupied':
        return 'Something already stands here.';
      case 'out_of_bounds':
        return 'The back ends here.';
      case 'needs_deck':
        return 'Up here it needs a finished high deck below.';
      case 'cannot_remove':
        return 'This has to stay.';
      case 'already_there':
        return 'There can only be one of these.';
      case 'out_of_reach':
        return 'That is out of reach.';
      case 'no_lift':
        return 'You need a rope lift for that.';
      case 'no_beds':
        return 'You need free beds for that.';
      case 'no_hands':
        return 'Everyone already has a task.';
      case 'not_yet':
        return `Ready again in ${f.duration(reject.ticks)}.`;
      case 'no_fork':
        return 'There is no fork right now.';
      case 'no_effect':
        return 'That would change nothing.';
      case 'no_altar':
        return 'You need a Blood Altar for that.';
      case 'nobody_to_offer':
        return 'There is nobody to give.';
      case 'beast_unwilling':
        return 'The beast does not obey right now.';
    }
  },

  events,

  alerts: {
    beast_hungry: ({ beast }: AlertFacts) => `${beast} is hungry`,
    beast_tired: ({ beast }: AlertFacts) => `${beast} is worn out`,
    beast_hurt: ({ beast }: AlertFacts) => `${beast} is unwell`,
    beast_angry: ({ beast }: AlertFacts) => `${beast} is angry`,
    leaning: ({ lean }: AlertFacts) => (lean > 0 ? 'Too heavy at the front' : 'Too heavy at the back'),
    overloaded: () => 'Too much load',
    food_low: () => 'Food is running low',
    people_hungry: () => 'People are starving',
    no_beds: () => 'Not enough beds',
    stores_full: () => 'Stores are full',
    frost_near: () => 'The frost is close',
    falling_behind: ({ person }: AlertFacts) => `${person ?? 'Somebody'} falls behind`,
    fork_soon: () => 'Fork ahead',
    no_builders: () => 'Nobody can build',
    hounds: () => 'Pale Hounds',
    demand: ({ beast }: AlertFacts) => `${beast} wants a life`,
  },

  remedies: {
    beast_hungry: 'Feed it (F) or rest in the meadows (Q).',
    beast_tired: 'Let it rest (Q) or walk slowly (W).',
    beast_hurt: 'Provide food, rest and less load. Keepers heal with herbs.',
    beast_angry: 'Scratch it (K), feed it (F) and fix what bothers it.',
    leaning: 'Move heavy buildings or build on the lighter side.',
    overloaded: 'Throw goods overboard or take something down.',
    food_low: 'Send gatherers to berries or build a moss garden.',
    people_hungry: 'There is no food left. Look for berries on the way.',
    no_beds: 'Build a tent or a house.',
    stores_full: 'Build a storehouse or use something up.',
    frost_near: 'Go faster and do not rest.',
    falling_behind: 'Slow down (W) or stop (Q).',
    fork_soon: 'Choose a way or the beast will decide.',
    no_builders: 'Everyone has a fixed task. Take people off somewhere.',
    hounds: 'Call everyone back with the horn. Stomp when the pack is under the forelegs.',
    demand: 'Offer somebody at the altar, or it takes one itself.',
  },

  bristling: {
    title: (beast) => `${beast} is about to shake!`,
    left: (time) => `${time} left`,
    hold: 'Hold on',
    calmAbout: 'Scratching or feeding lowers its anger. If that is enough, nothing happens.',
    holding: 'Everyone is holding on.',
  },

  hints: {
    site: {
      title: 'A site ahead',
      text: 'Click the wooden token on the belt above or the site itself. Gatherers then climb down and bring back what is there.',
    },
    fork: {
      title: 'The path forks',
      text: 'Compare the two ways and choose one. If you do nothing, the beast goes where it likes.',
    },
    tilt: {
      title: 'The load is uneven',
      text: 'The balance is at the bottom in the middle. Build on the lighter side or move something heavy.',
    },
    hunger: {
      title: 'The beast is hungry',
      text: 'Press F to feed it from the stores. It eats the same food as the people. Resting in the meadows, it grazes by itself.',
    },
    wish: {
      title: 'The beast has a wish',
      text: 'Grant it while it is shown at the top left. That lifts the mood for a while.',
    },
    behind: {
      title: 'Somebody cannot keep up',
      text: 'People on the ground have to catch up with the beast. Slow down (W) or stop (Q) and everyone will make it.',
    },
  },
  understood: 'Got it',

  time: {
    pause: 'Pause',
    paused: 'Paused',
    speed: (speed) => `${f.number(speed)}× speed`,
    elapsed: (time) => `${time} on the way`,
    menu: 'Menu',
  },
  horn: 'Blow the horn',
  hornAbout: 'Calls everyone on the ground back at once.',
  nobodyDown: 'Nobody is on the ground right now.',

  common: {
    close: 'Close',
    messages: 'Messages',
    space: 'Space',
  },

  loading: 'The beast is waking up …',
  loadingFailed: 'The game could not start. The browser has to allow WebGL 2 and WebAssembly.',

  title: {
    continue: 'Continue',
    continueAbout: (beast, leg, count) => `${beast}, stretch ${f.number(leg)}, ${people(count)}`,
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
    seedAbout: 'Same seed, same world. Leave it empty for a new one.',
    start: 'Set out',
    waits: (beast) => `${beast} is waiting for you.`,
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
    about: (beast, leg, count) => `${beast}, stretch ${f.number(leg)}, ${people(count)}`,
    ended: { arrived: 'arrived', beast_died: 'beast died', abandoned: 'abandoned', arrived_red: 'arrived red' },
    saved: (name) => `Saved: ${name}`,
    imported: (name) => `Added: ${name}`,
    errors: {
      unreadable: 'This file is not a save or is damaged.',
      too_new: 'This save comes from a newer version of the game.',
      missing: 'This save no longer exists.',
      storage_full: 'The browser has no room left. Delete an old save.',
      storage_blocked: 'The browser does not allow saving here, for example in a private window.',
    },
  },

  settings: {
    title: 'Settings',
    language: 'Language',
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
      ['The goal', 'Bring your beast to the Sun Valley before the frost catches up. Eight stretches lie ahead.'],
      [
        'Gathering',
        'Click sites along the way. Gatherers climb down at the rope lift. Whoever is on the ground has to catch up again, so do not speed up.',
      ],
      [
        'Building',
        'Everything weighs something. Spread it evenly, or the beast leans and tires. Full stores add weight too.',
      ],
      [
        'The beast',
        'It needs food, rest and attention. The top left shows what bothers it. When it gets angry, it shakes itself and throws buildings off.',
      ],
      ['New people', 'Travellers by the wayside join you if beds are free.'],
    ],
    keysTitle: 'Keys',
    keys: {
      pause: 'Pause',
      speed: 'Game speed',
      pace: 'Rest, slow, steady, fast',
      horn: 'Horn',
      feed: 'Feed',
      pet: 'Scratch',
      brace: 'Hold on',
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
      arrived: 'The Sun Valley',
      beast_died: (beast) => `Farewell, ${beast}`,
      abandoned: 'The back is empty',
    },
    arrived: [
      (beast, count) => `With its last strength, ${beast} carried ${people(count)} into the warm valley.`,
      (beast, count) => `${people(count)} step down into the sun, and ${beast} lies down in the grass.`,
      (beast, count) => `${people(count)} celebrate, and ${beast} rumbles so deeply that the orchards tremble.`,
    ],
    beastDied: (beast) => `${beast} died on the way. The people walk on and tell its story.`,
    abandoned: (beast) => `Nobody is left. ${beast} walks on alone.`,
    leaves: (count) => `${f.number(count)} of 3 leaves`,
    score: (score) => `${f.number(score)} points`,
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
    steps: (units) => `${f.number(units)} paces`,
    travelOn: 'Travel on',
    travelOnAbout: 'The path goes on for as long as you like.',
    again: 'New journey',
    home: 'Title screen',
  },
};
