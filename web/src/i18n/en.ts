/** Every word of the game, except for the encounters. */
import type {
  Absence,
  Absent,
  Aftermath,
  AlertCode,
  BedToCome,
  Biome,
  BloomSource,
  Bond,
  Boon,
  BuildingKind,
  BuildingSpec,
  DayPart,
  DeedFacts,
  Doing,
  Downfall,
  Ending,
  Event,
  FeverHud,
  FoeCount,
  FoeKind,
  Gift,
  Good,
  Grudge,
  Help,
  Hindrance,
  Job,
  Loss,
  Luck,
  Merit,
  MoodCause,
  Named,
  NextBed,
  Offence,
  Outcome,
  OutcomeKind,
  Pace,
  Peril,
  Place,
  Reject,
  RoadSign,
  Thought,
  Trouble,
  Wish,
} from '../generated/types';
import { HEAT_STEPS } from '../generated/layout';
import type { SaveError } from '../save';
import { format as f, type Goods } from './format';
import { fever } from './fever';
import { capital, gauges, lands, marks, reasonsOfLand, siteName, type DeepFacts } from './lands';
import { fireside, hours, lights, skies, weather } from './sky';
import { aftermath, deedsOfTheRoad, endings, tales } from './tales';

/** `count` with the matching word: 1 bed, 2 beds. */
const many = (count: number, one: string, more: string) => `${f.number(count)} ${count === 1 ? one : more}`;

const goods: Record<Good, string> = { wood: 'wood', stone: 'stone', food: 'food', herbs: 'herbs' };

/** What keeps a gatherer, for one and for more of them. The good news first. */
const absences: Record<Absence, [one: string, many: string]> = {
  brings: ['is bringing a load home', 'are bringing a load home'],
  away: ['is off to another place', 'are off to another place'],
  sleeps: ['sleeps', 'sleep'],
  eats: ['eats', 'eat'],
  hurt: ['is hurt', 'are hurt'],
  busy: ['is busy', 'are busy'],
  ill: ['is ill', 'are ill'],
};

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

/** What they become when they are improved. */
interface Better {
  name: string;
  effect: (then: BuildingSpec) => string;
  /** Before it is paid for: what is better than now, and what speaks against it. */
  gain: (then: BuildingSpec, now: BuildingSpec) => string;
  catch: string;
}
const moreBeds = (then: BuildingSpec, now: BuildingSpec) =>
  `${many(then.beds, 'bed', 'beds')} instead of ${f.number(now.beds)}, on the same ground.`;
const improved: Partial<Record<BuildingKind, Better>> = {
  tent: {
    name: 'Cabin',
    effect: (b) => `${many(b.beds, 'bed', 'beds')} behind planks, and a window with a light in it.`,
    gain: moreBeds,
    catch: 'A new Tent costs less, where there is room for one.',
  },
  house: {
    name: 'Longhouse',
    effect: (b) => `${many(b.beds, 'bed', 'beds')} under one long roof. Heavy.`,
    gain: moreBeds,
    catch: 'More mouths, and more of us worth a raid.',
  },
  lift: {
    name: 'Windlass',
    effect: (b) => `${f.number(b.slots)} gatherers climb down here, a third faster.`,
    gain: (then, now) =>
      `Room for ${f.number(then.slots)} gatherers instead of ${f.number(now.slots)}, and the rope runs a third faster.`,
    catch: 'Whoever hangs on it builds nothing.',
  },
  garden: {
    name: 'Covered Garden',
    effect: (b) => `${f.number(b.slots)} gardeners grow food under glass, in any cold.`,
    gain: () => 'Grows one and a half times as fast, and no cold stops it.',
    catch: 'It pays off late. How long is the road?',
  },
  deck: {
    name: 'Braced Deck',
    effect: () =>
      'Carries a second level on braces. More of it stays up there when the beast shakes or the wind blows.',
    gain: () => 'What stands up there takes far less harm, and people have a rail.',
    catch: 'An empty deck only gets heavier.',
  },
  lodge: {
    name: 'Infirmary',
    effect: (b) =>
      `${f.number(b.slots)} keepers for the beast, and three beds for the sick and the wounded. As long as a keeper is there, the sick get well without herbs.`,
    gain: () => 'Three beds apart from the healthy. The sick get well there without herbs, and nobody else catches it.',
    catch: 'As long as somebody lies there, one keeper is missing from the beast.',
  },
  store: {
    name: 'Tarred Store',
    effect: (b) => `Room for ${f.number(b.storage)} more goods, and no water gets in.`,
    gain: () => 'Whatever is in there stays dry in every deep of the Shallow Sea.',
    catch: 'Tar burns twice as fast.',
  },
};

/** How a building helps another that stands beside it. */
const bonds = {
  hoist: { name: 'The hoist', does: 'every load is bigger' },
  bolts: { name: 'Bolts at hand', does: 'it loads faster' },
  fresh: { name: 'Fresh from the bed', does: 'every harvest is bigger' },
  herbs: { name: 'Between the beds', does: 'herbs grow there as well' },
  embers: { name: 'Embers next door', does: 'the pitch is hot in half the time' },
  warm: { name: 'Warm walls', does: 'whoever sleeps there is rested sooner' },
  drill: { name: 'The war drum', does: 'the guards strike faster' },
  spotter: { name: 'A pair of eyes', does: 'the archers miss half as often' },
} satisfies Record<Bond, { name: string; does: string }>;

/** Only what has been improved bears a name. */
interface House {
  kind: BuildingKind;
  name: string | null;
}
const called = ({ kind, name }: House) => (name ? `${name}’s ${improved[kind]!.name}` : buildings[kind]);
/** The same within a sentence, and at its beginning. */
const theHouse = (house: House) => (house.name ? called(house) : `the ${called(house)}`);
const TheHouse = (house: House) => (house.name ? called(house) : `The ${called(house)}`);
/** What burns behind us where there is no wood. */
type Fuel = House | 'chair';
/** The building that gets a bed ready, and in what time. */
const houseToCome = ({ kind, grade, ticks }: BedToCome) =>
  `${grade > 0 ? improved[kind]!.name : buildings[kind]}${ticks === null ? '' : `, ${f.span(ticks)}`}`;
const theFuel = (fuel: Fuel) => (fuel === 'chair' ? 'the good chair' : theHouse(fuel));

const jobs = {
  gatherer: { task: 'Gatherer', plural: 'Gatherers' },
  gardener: { task: 'Gardener', plural: 'Gardeners' },
  cook: { task: 'Cook', plural: 'Cooks' },
  keeper: { task: 'Keeper', plural: 'Keepers' },
  drummer: { task: 'Drummer', plural: 'Drummers' },
  scout: { task: 'Scout', plural: 'Scouts' },
  guard: { task: 'Guard', plural: 'Guards' },
  bowman: { task: 'Archer', plural: 'Archers' },
} satisfies Record<Job, { task: string; plural: string }>;

const pieces = (list: readonly House[]) => f.counted(list.map(called));
const named = (list: readonly House[]) => f.list(pieces(list));
const people = (count: number) => many(count, 'person', 'people');
const somebody = (person: string | null, count: number) => (count > 1 ? people(count) : (person ?? 'Somebody'));

/** More than this are only counted. The dead are always named. */
const MANY = 2;

/** A long list becomes a number, with the one that hurts the most: above all what bears a name. */
function buildingsOf(list: readonly House[]): string {
  if (pieces(list).length <= MANY) return named(list);
  const dear = DEAR.flatMap((kind) => list.filter((e) => e.kind === kind));
  const worst = list.find((e) => e.name) ?? dear[0];
  const count = `${f.number(list.length)} buildings`;
  return worst ? `${count}, ${called(worst)} among them` : count;
}
/** Whoever loses such a house loses somebody once more. */
const andSign = (list: readonly House[]) => (list.length === 1 && list[0]!.name ? ', sign and all' : '');
const DEAR: readonly BuildingKind[] = [
  'lift',
  'altar',
  'ballista',
  'guardhouse',
  'kettle',
  'nest',
  'drum',
  'lodge',
  'kitchen',
  'garden',
  'store',
  'lookout',
  'house',
];

/** What would do the beast good, while nothing speaks against us. `null`: it is content without. */
const misses: Record<MoodCause, string | null> = {
  fed: 'could eat something',
  rested: 'could use a rest',
  soothed: 'would like a scratch',
  memory: 'waits for a kindness',
  balance: null,
  load: null,
  pace: null,
  cold: null,
  pain: null,
  cruelty: null,
  weather: null,
};

/** What a bad memory is about. */
const grudges: Record<Grudge, string> = {
  no_rest: 'asked in vain for a rest',
  no_treat: 'asked in vain for a treat',
  no_scratch: 'asked in vain for a scratch',
  no_stroll: 'asked in vain to slow down',
  no_horn: 'did not get to hear the horn',
  wounds: 'has not forgotten the blows',
  ordered: 'was made to shake itself',
  calf: 'mourns the calf',
  losses: 'mourns those who are gone',
};

/** What has made the beast angry, told while the anger lasts. */
const offences: Record<Offence, string> = {
  blows: 'was struck by our enemies',
  hooks: 'felt hooks in its flank',
  hunger: 'went hungry for too long',
  weariness: 'was tired for too long',
  lean: 'was loaded unevenly',
  load: 'had to carry too much',
  haste: 'was driven too hard',
  cold: 'was cold for too long',
  pain: 'was in pain for too long',
  memory: 'was let down by us',
  cruelty: 'suffered at our hands',
  weather: 'had enough of the weather',
};

const raising: Record<Help, string> = {
  feed: 'Feed it (F).',
  scratch: 'Scratch it (S).',
  lighten: 'Throw goods overboard (I).',
};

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
  shot: (names, several) => `${names} ${several ? 'were' : 'was'} shot.`,
  crushed: (names, several) => `${names} ${several ? 'lie' : 'lies'} under a boulder.`,
  burnt: (names) => `${names} did not get out of the fire.`,
  pecked: (names) => `The crows got ${names}.`,
  swallowed: (names) => `The Wyrm swallowed ${names}.`,
  given: (names) => `${names} went with the clan.`,
  turned: (names) => `${names} fights for the clan now.`,
  fever: (names) => `${names} died of the fever.`,
  went_alone: (names) => `${names} went down the rope alone, so that nobody else would catch it.`,
  nursed: (names, several) => `${names} ${several ? 'stay' : 'stays'} with the sister.`,
  came_in_spring: (names) => `${names} came after us in spring.`,
  stayed: (names) => `${names} stayed behind, and looked happy.`,
  drowned: (names) => `The sea has ${names}.`,
  taken: (names, several) =>
    `The Herons have ${names}. ${several ? 'They' : 'Somebody'} waved until the haze took them.`,
};
/** Of whoever has gone to one of our dead. */
const wentTo = (name: string) => `went to ${name}`;

const foes: Record<FoeKind, readonly [one: string, more: string]> = {
  hound: ['Pale Hound', 'Pale Hounds'],
  reaver: ['Reaver', 'Reavers'],
  archer: ['archer', 'archers'],
  butcher: ['Butcher', 'Butchers'],
  cart: ['war cart', 'war carts'],
  crow: ['gore crow', 'gore crows'],
  troll: ['crag troll', 'crag trolls'],
  wyrm: ['Carrion Wyrm', 'Carrion Wyrms'],
  hushed: ['Hushed', 'Hushed'],
  ringer: ['Ringer', 'Ringers'],
  dry: ['Dry', 'Dry'],
  host: ['Host', 'Hosts'],
  heron: ['Heron', 'Herons'],
  old_heron: ['Old Heron', 'Old Herons'],
};

/** Who is in bloom because of the same thing. */
const inBloom = (names: readonly string[]) => `${f.list(names)} ${names.length > 1 ? 'are' : 'is'} in bloom`;
const BLOOMS: Record<BloomSource, (names: readonly string[]) => string> = {
  cap: (names) => `${inBloom(names)}.`,
  road: (names) => `${f.list(names)} came back up with a smile, and ${names.length > 1 ? 'are' : 'is'} in bloom.`,
  host: (names) =>
    `One of them put an arm around ${f.list(names)}. ${names.length > 1 ? 'They are' : 'Now somebody else is'} in bloom.`,
  table: (names) => `${f.list(names)} sat there a little longer, and ${names.length > 1 ? 'are' : 'is'} in bloom.`,
  nurse: (names) => `${f.list(names)} ${names.length > 1 ? 'are' : 'is'} well, and in bloom.`,
};

const counted = (list: readonly FoeCount[]) => f.list(list.map(({ kind, count }) => many(count, ...foes[kind])));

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
      stroll: `${beast} wants a slow walk.`,
      horn: `${beast} wants to hear the horn.`,
    })[e!.wish],
  wish_granted: (_, beast) => `${beast} got what it wanted. It will remember.`,
  wish_ignored: (_, beast) => `${beast} waited in vain. It will remember.`,
  restless: (_, beast) => `${beast} is growing angry.`,
  bristles: (_, beast) => `${beast} bristles.`,
  shake_averted: (_, beast) => `${beast} has calmed down.`,
  shake_begins: (_, beast) => `${beast} shakes itself.`,
  shake_ends: () => 'It is over.',
  horn: () => 'The horn calls everyone home.',
  delivered: (list) => {
    const sums = new Map<Good, number>();
    for (const e of list) sums.set(e.good, (sums.get(e.good) ?? 0) + e.amount);
    return `Brought in: ${f.list([...sums].map(([good, amount]) => f.amount(amount, goods[good])))}.`;
  },
  stores_full: () => 'The stores are full. The rest stays by the road.',
  site_empty: () => 'Nothing left to gather there.',
  building_placed: (list) => `Work begins: ${f.list(list.map((e) => buildings[e.kind]))}.`,
  building_done: (list) => `Finished: ${named(list)}.`,
  bonded: (list) =>
    list
      .map((e) => `${buildings[e.kind]} and ${buildings[e.other]} are good neighbours: ${bonds[e.bond].does}.`)
      .join(' '),
  building_improved: (list) => `${named(list)} ${list.length > 1 ? 'stand' : 'stands'}.`,
  building_damaged: (list) => `Damaged: ${buildingsOf(list)}.`,
  building_repaired: (list) => `Mended: ${buildingsOf(list)}.`,
  building_lost: (list) => {
    if (list[0]!.thrown) return `Lost: ${buildingsOf(list)}${andSign(list)}.`;
    const back = list.reduce<Goods>((sum, e) => sum.map((amount, i) => amount + e.back[i]!) as Goods, [0, 0, 0, 0]);
    const kept = f.goods(back, goods);
    return `Taken down: ${buildingsOf(list)}.${kept && ` ${kept} back.`}`;
  },
  joined: (list) => {
    const names = list.flatMap((e) => e.names);
    return `${f.list(names)} ${names.length > 1 ? 'climb' : 'climbs'} up and ${names.length > 1 ? 'stay' : 'stays'}.`;
  },
  turned_away: (list) => {
    const count = people(list.reduce((sum, e) => sum + e.count, 0));
    return list.some((e) => e.rag)
      ? `${count} by the road saw the yellow rag. They waved from where they stood.`
      : `${count} asked for a place. There was no bed. They watched us go.`;
  },
  falling_behind: (list) =>
    `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'are' : 'is'} falling behind. Slow down.`,
  caught_up: (list) => `${f.list(list.map((e) => e.name))} made it back to the rope.`,
  person_lost: (list, beast) => {
    const names = f.list(list.map((e) => e.name));
    const [{ loss, to }] = list as [Extract<Event, { ev: 'person_lost' }>];
    return to ? `${names} ${wentTo(to)}.` : losses[loss](names, list.length > 1, beast);
  },
  fork_ahead: () => 'The road forks ahead.',
  fork_taken: ([e], beast) =>
    e!.by_beast ? `${beast} chose the ${lands[e!.biome].name}.` : `The road leads into the ${lands[e!.biome].name}.`,
  leg_begins: ([e]) => `Stretch ${e!.leg + 1}: the ${lands[e!.biome].name}.`,
  frost_near: () => 'The Frost is close. Breath turns white.',
  frost_here: () => 'The Frost has caught us.',
  frost_gone: () => 'The Frost falls behind.',
  more_coming: ([e]) => `The others: ${counted(e!.foes)}.`,
  burnt_for_road: ([e]) => `${TheHouse(e!)} goes into the fire.`,
  road_lit: () => 'We burn the road behind us.',
  frost_shies: ([e]) =>
    e!.blood
      ? `The Frost shies back from its hot blood: ${f.span(e!.ticks)} more for us.`
      : `The Frost shies back from the fire: ${f.span(e!.ticks)} more for us.`,
  foes_burnt: (list) => {
    const count = list.reduce((sum, e) => sum + e.count, 0);
    return `${count === 1 ? 'One of them stands' : `${f.number(count)} of them stand`} in the fire.`;
  },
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
  hounds_gone: ([e]) => {
    if (e!.barred) return 'The hounds do not follow us in here.';
    return e!.crushed ? 'The hounds have had enough.' : 'The hounds turn back.';
  },
  travellers_torn: ([e]) =>
    `The hounds were faster than us. ${f.list(e!.names)} ${e!.names.length > 1 ? 'were' : 'was'} waiting by the road.`,
  scout_gone: ([e]) =>
    e!.told ? 'The scout got away. He will tell the others how well we live.' : 'The scout will tell nobody anything.',
  hound_crushed: (list) => {
    const shot = list.filter((e) => e.shot).length;
    const under = list.length - shot;
    const above = under > 0 ? f.number(shot) : many(shot, 'hound', 'hounds');
    const told = [
      under > 0 && `${many(under, 'hound', 'hounds')} under the hooves`,
      shot > 0 && `${above} shot from above`,
    ];
    return `${told.filter(Boolean).join(', ')}.`;
  },
  bitten: (list) => `Bitten: ${f.list([...new Set(list.map((e) => e.name))])}.`,
  stomped: (list, beast) => {
    const crushed = list.reduce((sum, e) => sum + e.crushed, 0);
    return crushed ? `${beast} stomps. ${many(crushed, 'hound', 'hounds')} less.` : `${beast} stomps.`;
  },
  demands_life: (_, beast) => `${beast} wants a life.`,
  devoured: ([e], beast) => `${beast} turned its head and took ${e!.name}.`,
  raid_coming: ([e]) =>
    e!.known ? `${counted(e!.foes)} ${e!.ahead ? 'on the road ahead' : 'behind us'}.` : t.war.torches(e!.ahead),
  raid_begins: ([e]) => `${counted(e!.foes)}. They are here.`,
  wyrm_leaves: () => 'The Carrion Wyrm has had enough of us, and digs on.',
  foes_flee: (list) => {
    if (list.some((e) => e.dread)) return 'They see what we have made of it, and run.';
    const count = list.reduce((sum, e) => sum + e.count, 0);
    return `They have had enough. ${count === 1 ? 'One of them runs' : `${f.number(count)} of them run`}.`;
  },
  raid_ends: () => 'They are gone.',
  foes_slain: ([e]) =>
    e!.kind === 'wyrm'
      ? 'The Carrion Wyrm is dead. It takes everybody a while to believe it.'
      : e!.kind === 'ringer'
        ? 'He was only on duty.'
        : `Slain: ${counted([e!])}.`,
  loot_won: ([e]) => `Taken from the dead: ${f.goods(e!.goods, goods)}.`,
  robbed: (list) => {
    const sum = list.reduce((all, e) => all + e.amount, 0);
    return `They carry off ${f.number(sum)} ${list.every((e) => e.good === list[0]!.good) ? goods[list[0]!.good] : 'goods'}.`;
  },
  wounded: (list) => {
    const names = [...new Set(list.map((e) => e.name))];
    if (names.length > MANY) return `${f.number(names.length)} of us are wounded.`;
    return `${f.list(names)} ${names.length > 1 ? 'are' : 'is'} wounded.`;
  },
  tended: (list) => `${f.list([...new Set(list.map((e) => e.name))])} will live.`,
  beast_struck: (_, beast) => `${beast} is hit.`,
  tossed: ([e]) => (e!.hits > 0 ? 'Something large flies past the town.' : 'The horns hit nothing but air.'),
  roared: ([e]) => (e!.scared > 0 ? `${f.number(e!.scared)} of them stand frozen.` : 'Nobody was there to hear it.'),
  harpooned: () => 'A harpoon holds. We are dragging a cart.',
  chain_cut: ([e]) => (e!.left > 0 ? `One chain is off. ${f.number(e!.left)} still hold.` : 'The last chain is off.'),
  boulder_hits: () => 'A boulder hits the town.',
  pitch_poured: () => 'The pitch burns on more than stone.',
  troll_fed: () => 'The troll sits down to eat and lets us pass.',
  arms_taken: ([e]) => (e!.on ? 'Everybody takes what is sharp.' : 'The rakes are rakes again.'),
  fire_breaks_out: (list) =>
    list.length > MANY ? `${f.number(list.length)} buildings are on fire.` : `Fire: ${named(list)}.`,
  fire_out: (list) => `The fire is out: ${named(list)}.`,
  burnt_down: (list) => `Burned to the ground: ${named(list)}${andSign(list)}.`,
  buried: ([e]) => `${e!.name} lies by the road, under stones, with a light.`,
  unburied: ([e]) => `${e!.name} is still lying there. The crows have noticed.`,
  encounter_ahead: () => 'Something is waiting by the road ahead.',
  encounter_opens: ([e]) => `${tales[e!.kind].title}.`,
  encounter_missed: ([e]) =>
    `${tales[e!.kind].title}: ${e!.fought ? 'we were fighting as we went by.' : 'there was nothing we could do. We looked straight ahead.'}`,
  encounter_begins: () => 'We stop.',
  encounter_ends: ([e], beast) => endings[e!.ending]({ beast, joined: e!.joined, lost: e!.lost, whom: e!.whom }),
  aftermath: ([e], beast) => aftermath[e!.what](e!.names, beast, e!.frost),
  land_warns: ([e]) => `${gauges[e!.gauge].warns}.`,
  land_left: ([e]) => lands[e!.biome].behind?.(f.goods(e!.goods, goods)) ?? '',
  clan_stays_behind: () => 'The clan does not follow us in here.',
  hushed_wake: (list) => {
    const count = list.reduce((sum, e) => sum + e.count, 0);
    return `${count === 1 ? 'One of them is' : `${f.number(count)} of them are`} up.`;
  },
  hushed_lose_us: () => 'They have lost us, and go back to bed.',
  sleepwalker_comes: () => 'One of them walks in his sleep.',
  sleepwalker_wakes: () => 'The sleepwalker is awake.',
  hushed_mourned: () => 'That was somebody in a nightgown.',
  city_empty: ([e]) =>
    e!.finds > 0
      ? `Nobody is left to wake. The doors stand open, and ${f.words(e!.finds)} of them ${e!.finds === 1 ? 'is' : 'are'} worth a visit.`
      : 'Nobody is left to wake. Now we may be loud.',
  ringer_seen: ([e]) =>
    e!.asleep
      ? `The last watchman sleeps. Below ${f.percent(e!.limit)} he will not hear us.`
      : `This watchman never sleeps. Below ${f.percent(e!.limit)} he has nothing to report.`,
  ringer_passed: ([e]) =>
    e!.asleep ? 'He raises a hand in his sleep. We pass.' : 'He listened for a long time, and found nothing to report.',
  ringer_wakes: () => 'The last watchman wakes.',
  ringer_answered: () => 'He hears the horn, and sits down.',
  child_awake: () => 'The child is awake, and loud, and nobody minds.',
  fell_ill: (list) => {
    const names = list.map((e) => e.name);
    if (names.length > MANY) return `${f.list(names)} have the fever.`;
    return list
      .map(({ name, from, source }) => {
        if (from !== null) return `${name} has it from ${from}.`;
        if (source === 'camp') return `${name} has brought the cough aboard.`;
        return source === 'dead' ? `${name} was too close to the dead, and coughs.` : `${name} coughs.`;
      })
      .join(' ');
  },
  cured: (list) => `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'are' : 'is'} well again.`,
  fever_over: ([e]) => `The fever is over.${e!.rags > 0 ? ' The yellow rag comes down.' : ''}`,
  rag_hung: ([e]) => (e!.on ? `The yellow rag hangs on ${theHouse(e!)}.` : `The yellow rag is off ${theHouse(e!)}.`),
  blanket_folded: ([e]) =>
    e!.stays ? `${e!.name} has spread the blanket out again.` : `${e!.name} has folded the blanket.`,
  met_again: ([e]) =>
    e!.lives
      ? `There stands ${e!.name} by the road, thin and well, and waves with the blanket.`
      : `A small cairn by the road, and our blanket on it. ${e!.name} did not get any farther.`,
  cough_left: () => 'They stayed where they were. So did the cough.',
  frost_goes_around: ([e]) => `The Frost goes around the dunes: ${f.span(e!.ticks)} more for us.`,
  // Bound together, so that no line begins with half of it.
  beast_sinks: (_, beast) => `${beast} lies down. Not\xa0here, we\xa0tell\xa0it. Not\xa0here.`,
  fainted: (list) => `${f.list(list.map((e) => e.name))} dropped in the heat.`,
  dry_rise: (list) => {
    const count = list.reduce((sum, e) => sum + e.count, 0);
    return `${count === 1 ? 'One of them rises' : `${capital(f.words(count))} of them rise`} from the sand.`;
  },
  dry_drinks: (list) =>
    `They kneel at our stores and drink: ${f.number(list.reduce((sum, e) => sum + e.food, 0))} food.`,
  dry_crumbles: (list) =>
    `The light has ${list.length === 1 ? 'one' : f.words(list.length)} of them. Only sand is left.`,
  night_raises: ([e]) => `It is dark. ${capital(f.words(e!.count))} of them ${e!.count === 1 ? 'gets' : 'get'} up.`,
  light_sweeps: () => 'There is a little sand on the stairs.',
  storm_bares: () => 'The storm has moved a dune. Under it lies a wreck.',
  mirage_fades: ([e]) =>
    e!.names.length > 0 ? `${f.list(e!.names)} brought back sand.` : 'Nothing there but hot air.',
  cap_bursts: (list) => {
    const names = list.flatMap((e) => e.names);
    return names.length > 0 ? `A cap bursts: ${inBloom(names)}.` : 'A cap bursts, and nobody stands beside it.';
  },
  host_bursts: (list) => {
    const names = list.flatMap((e) => e.names);
    return `It goes up in a cloud.${names.length > 0 ? ` ${capital(inBloom(names))}.` : ''}`;
  },
  blooms: (list) =>
    [...Map.groupBy(list, ({ source }) => source)]
      .map(([source, some]) => BLOOMS[source](some.map(({ name }) => name)))
      .join(' '),
  caps_die: ([e]) => (e!.frost ? 'The cold gets every cap on our roofs.' : 'The smoke gets every cap on our roofs.'),
  wood_calls: ([e]) => `The wood calls ${f.words(e!.count)} of us. ${capital(f.words(e!.hold))} can hold somebody.`,
  torn_away: (list) => `${f.list(list.map((e) => e.name))} tore away.`,
  called_back: (list) => {
    const names = [...new Set(list.map((e) => e.name))];
    const herbs = list.reduce((sum, e) => sum + e.herbs, 0);
    return `${capital(f.words(herbs))} herbs, and ${f.list(names)} ${names.length > 1 ? 'know' : 'knows'} us again.`;
  },
  bloom_falls: (list) =>
    list.length > 1
      ? `It falls off ${f.list(list.map((e) => e.name))}. They are hungry, tired and in tears.`
      : `It falls off ${list[0]!.name}: hungry, tired and in tears.`,
  dead_gets_up: ([e]) => `${e!.name} gets up, smiling.`,
  friend_among_them: ([e]) => `${e!.name} is with them, and has saved us a place.`,
  beast_dreams: ([e], beast) => `${beast} dreams, and walks where it likes: ${f.span(e!.ticks)}.`,
  deep_begins: ([e]) =>
    e!.over > 0 ? `We wade into a deep, ${f.percent(e!.over)} too heavy.` : 'We wade into a deep, and it lets us pass.',
  wave: (list) => {
    const taken = list.reduce<Goods>((sum, e) => sum.map((amount, i) => amount + e.goods[i]!) as Goods, [0, 0, 0, 0]);
    const names = list.flatMap((e) => e.names);
    // Whoever has gone overboard is told of by name anyway.
    if (taken.some((amount) => amount > 0)) {
      const swallows = list.some(({ chokes }) => chokes > 0) ? ' The beast swallows water.' : '';
      return `The wave takes ${f.goods(taken, goods)}.${swallows}`;
    }
    return names.length > 0 || list.some(({ hurt }) => hurt > 0)
      ? 'The wave goes over everything that stands low.'
      : 'A wave rolls past below our planks.';
  },
  deep_ends: ([e]) =>
    e!.dry
      ? 'We are out of the deep, and our feet are dry.'
      : e!.goods.some((amount) => amount > 0)
        ? `We are out of the deep. It keeps ${f.goods(e!.goods, goods)}.`
        : 'We are out of the deep, and dripping.',
  swims: (list) =>
    `${f.list(list.map((e) => e.name))} ${list.length > 1 ? 'are' : 'is'} in the water, and can swim for ${f.span(list[0]!.ticks)}.`,
  herons_stay: ([e]) =>
    e!.ashore
      ? 'The Herons stop at the shore. On land they are only very tall.'
      : 'The Herons stop at the edge of the deep. Their stilts are not long enough.',
  hooked: ([e]) => `${e!.name} sits in a basket and waves. One of the hooks was quicker.`,
  basket_spills: ([e]) => {
    const { names, found } = e!;
    const lost = found && `${found} sat in the basket, too, lost for so long, and asks who has the bed now.`;
    const fallen =
      names.length > 0 &&
      `${f.list(names)} ${names.length > 1 ? 'fall' : 'falls'} out of the basket and into the water.`;
    return [fallen, lost].filter(Boolean).join(' ');
  },
  day_turns: ([e], beast) => hours.slept(beast, e!.sleepless),
  weather_sighted: ([e]) => `${skies[e!.kind].name} on the road ahead: ${f.span(e!.ticks)}.`,
  weather_begins: ([e]) => skies[e!.kind].begins,
  weather_ends: ([e]) =>
    `${many(e!.hurt, 'building is', 'buildings are')} damaged. Mending takes ${f.number(e!.wood)} wood.`,
  gust: ([e]) => {
    const { hurt, thrown, held } = e!;
    if (held) return 'We held on, and the gust took little.';
    const tears = hurt > 0 && `tears at ${many(hurt, 'building', 'buildings')}`;
    const throws = thrown > 0 && `throws ${f.words(thrown)} of us down`;
    return `A gust ${[tears, throws].filter(Boolean).join(' and ')}.`;
  },
  evening_circle: ([e]) => fireside(e!.tale),
  light_seen: ([e]) => `A light on the road ahead.${e!.kind ? ` ${lights[e!.kind].scouted}` : ''}`,
  light_reached: ([e]) => lights[e!.kind].reached,
};

/** What a lost journey failed by. */
const causes: Record<Downfall, (beast: string, leg: string) => string> = {
  frost: (beast, leg) => `The Frost caught up with ${beast} in stretch ${leg} and did not let go.`,
  hunger: (beast, leg) => `The food ran out in stretch ${leg}. ${beast} lay down and did not get up.`,
  exhaustion: (beast, leg) => `In stretch ${leg} the strength of ${beast} was gone. It lay down and did not get up.`,
  burden: (beast, leg) => `In stretch ${leg} ${beast} carried more than it could, until it could not.`,
  wounds: (beast, leg) => `${beast} bled to death in stretch ${leg}, from the wounds we had opened.`,
  foes: (beast, leg) => `${beast} fell in stretch ${leg}, to axes and spears.`,
  hounds: (beast, leg) => `The Pale Hounds pulled ${beast} down in stretch ${leg}.`,
  nobody_left: (beast, leg) => `In stretch ${leg} the last of us was gone. ${beast} walks on alone.`,
};

/** One honest sentence about what would have helped. */
const help: Record<Exclude<Downfall, 'nobody_left'>, string> = {
  frost: 'Rest while the Frost is minutes behind. Once it is close, every stop costs more than it gives.',
  hunger: 'Let it graze: it does so by itself when it rests where grass grows. And feed it before it is starving.',
  exhaustion:
    'A short rest in time is worth more than a long one too late. An even load and a Drum Tower spare its strength.',
  burden: 'Throw goods overboard and take heavy houses down before it gets weak. A weak beast carries less.',
  wounds: 'Let one wound close before you open the next. Keepers with herbs close them sooner.',
  foes: 'Stomp (C) whoever hacks at its legs. Archers and a ballista keep the others away.',
  hounds: 'Stomp (C) when the pack is at its feet, or burn the road (L): no hound goes through fire.',
};

/** The same for a town that died out: it goes by what most of them died of. */
function helpForPeople(book: readonly Named[]): string {
  const fates = book.flatMap(({ fate }) => (fate ? [FATES[fate]] : []));
  const most = fates.toSorted((a, b) => fates.filter((x) => x === b).length - fates.filter((x) => x === a).length)[0];
  return most ? peopleHelp[most] : '';
}

type Fate = 'hunger' | 'frost' | 'foes' | 'road' | 'altar' | 'heart' | 'fever';
const FATES: Record<Loss, Fate> = {
  starved: 'hunger',
  frozen: 'frost',
  torn: 'foes',
  slain: 'foes',
  shot: 'foes',
  crushed: 'foes',
  burnt: 'foes',
  pecked: 'foes',
  swallowed: 'foes',
  shaken: 'road',
  left_behind: 'road',
  fell: 'road',
  offered: 'altar',
  devoured: 'altar',
  given: 'altar',
  gave_up: 'heart',
  turned: 'heart',
  fever: 'fever',
  went_alone: 'fever',
  nursed: 'fever',
  came_in_spring: 'fever',
  stayed: 'heart',
  drowned: 'road',
  taken: 'foes',
};
const peopleHelp: Record<Fate, string> = {
  hunger: 'Send for food before the stores are empty. A Moss Garden feeds the town where nothing grows.',
  frost: help.frost,
  foes: 'Guards have to be there before the horn sounds. Call to arms (M) in time, and let nobody down when hounds howl (H).',
  road: 'Hold on (X) before it shakes. Walk slowly (W) or rest (Q) while somebody is down on the road.',
  altar: 'Whoever pays with lives runs out of people. Let it calm down before it asks again.',
  heart: 'Beds, warm meals and keepers with herbs make people stay.',
  fever: 'Hang the yellow rag on a house at the first cough, and keep some herbs for the keepers.',
};

function arrival(kind: OutcomeKind, beast: string, alive: readonly string[], leaves: number): string {
  const count = people(alive.length);
  if (kind === 'arrived_red') {
    return `It stands in the Sunvale and does not lie down. ${count} climb off, quickly, and nobody turns their back to ${beast}.`;
  }
  if (alive.length === 1) return `${beast} made it to the valley. ${alive[0]} climbs down alone.`;
  if (alive.length <= FEW)
    return `${beast} made it to the valley. ${f.list(alive)} climb down and look for the others.`;
  return [
    `With the last of its strength, ${beast} carried ${count} into the valley.`,
    `${count} climb down into the sun, and ${beast} lies down in the grass.`,
    `${count} dance in the orchards, and ${beast} rumbles until the apples fall.`,
  ][Math.min(3, Math.max(1, leaves)) - 1]!;
}
/**
 * What we did better than those before us, or no better, land by land. `last`:
 * the last stretch that lies behind us, counting from 0.
 */
function lessons(cause: Downfall | null, { book, passed = [] }: Outcome['record'], last: number): string {
  const ways = passed.map((way, i) => ({ ...way, leg: last - (passed.length - 1 - i) }));
  const paid = (leg: number) => book.some((named) => named.fate !== null && named.leg === leg);
  const better: Record<Biome, (ways: readonly { clean: boolean; leg: number }[]) => boolean> = {
    meadow: () => cause !== 'frost',
    highland: (legs) => legs.some(({ leg }) => paid(leg)),
    ruins: (legs) => legs.every(({ clean }) => clean),
    desert: (legs) => legs.every(({ clean }) => clean),
    fungal: (legs) => legs.every(({ clean }) => clean),
    sea: (legs) => legs.every(({ clean }) => clean),
  };
  const told = Map.groupBy(ways, ({ biome }) => biome);
  // What is said with a smile in the valley is not said over graves.
  const words = (biome: Biome) => (cause && lands[biome].lost) || lands[biome].passed;
  return [...told].map(([biome, legs]) => words(biome)[better[biome](legs) ? 0 : 1]).join(' ');
}
/** What we did by the road that is told again and again. */
const GREAT: ReadonlySet<Ending> = new Set<Ending>(['village_saved', 'well_saved', 'hanged_freed']);
/** So few that nobody dances. */
const FEW = 3;

/** Whoever stayed behind with the fever and came over the pass after us. */
function inSpring(book: readonly Named[]): string {
  const names = book.filter(({ fate }) => fate === 'came_in_spring').map(({ name }) => name);
  return names.length > 0 ? `In spring ${f.list(names)} came over the pass, thin and very loud.` : '';
}

/** The houses that still bear a name at the end, those of our dead before all others. */
function signs(houses: readonly House[], book: readonly Named[], arrived: boolean): string {
  const dead = new Set(book.filter(({ fate }) => fate).map(({ name }) => name));
  const theirs = houses.filter(({ name }) => dead.has(name!));
  const told = (theirs.length > 0 ? theirs : houses).slice(0, MANY);
  const all = f.list(told.map(called));
  if (!arrived) return `${all} ${told.length > 1 ? 'stand' : 'stands'} empty.`;
  if (theirs.length === 0) return `${all} came all the way with us.`;
  return `${all} came all the way. ${f.list(told.map(({ name }) => name!))} did not.`;
}

/** Why nothing can be done at the altar. */
export type AltarTrouble = 'gone' | 'broken' | 'unfinished';
export type LiftState = AltarTrouble | 'improving';

export interface AlertFacts {
  beast: string;
  /** Which way the beast leans: 1 to the front, -1 to the back. */
  lean: number;
  /** Ticks until a worn out beast gets up, 0 while it stands. */
  rises: number;
  /** Whom it is about, the worst off, and how many there are. */
  person: string | null;
  count: number;
  /** Goods that are missing to end it. */
  missing: Goods;
  /** Foes among the houses. */
  aboard: number;
  /** The building it is about, the first of them. */
  building: House | null;
  /** It cannot get any worse. */
  worst: boolean;
  /** Why no rope hangs down. */
  lift: LiftState;
  /** What the land measures has gone too far. */
  awake: boolean;
  /** The Gray Fever, while somebody has it. */
  fever: FeverHud | null;
  /** So many hear the edge of the wood and have nobody, or will hear it in this time. */
  edge: { count: number; calls: string | null; holds: boolean } | null;
  /** Whoever is among the houses only wants to put an arm around us. */
  hosts: boolean;
  /** The deep ahead or the one we are in, and how long whoever it is about can still swim. */
  deep: DeepFacts | null;
  swims: string | null;
  /** There is danger, and room for one short line only. */
  brief: boolean;
}

interface ThirstFacts {
  /** The beast lies there and cannot walk, and food would bring it to its feet. */
  lies: boolean;
  feeds?: boolean;
  /** Its strength does not last until we are out of the shade. */
  spent?: boolean;
  /** It stands, or is so slow that they keep up with it. */
  still: boolean;
  dark: boolean;
  /** Time until it is light again, if anybody knows. */
  light?: string | null;
  shaded: boolean;
  aboard: boolean;
  armed: boolean;
  /** It runs, and right into them. */
  runs?: boolean;
  /** The Frost is too close to stop for anybody. */
  chased?: boolean;
}

export const t = {
  format: f,

  goods,
  buildings,
  bonds,
  called,
  theHouse,
  lands,
  gauges,
  fever,
  reasonsOfLand,
  marks,
  siteName,
  hours,
  skies,
  weather,

  jobs,
  /** One name for whoever has no post, here, in the counter and in every advice. */
  noJob: 'Builder: builds, mends, has no post',
  /** Somebody could work there, but nobody does. */
  idlePosts: {
    gatherer: 'nobody can be sent down',
    gardener: 'nothing grows',
    cook: 'the oven is cold',
    keeper: 'nobody looks after the beast',
    drummer: 'the drum is silent',
    scout: 'nobody is on the lookout',
    guard: 'nobody stands guard',
    bowman: 'the nest is empty',
  } satisfies Record<Job, string>,

  effects: {
    hearth: () => 'Food, warmth and company.',
    tent: (b) => `${many(b.beds, 'bed', 'beds')}. Light and quick to put up.`,
    house: (b) => `${many(b.beds, 'bed', 'beds')} behind thick walls. Wounds heal faster there.`,
    store: (b) => `${f.number(b.storage)} more goods, at half their weight. Whatever we build costs a fifth less.`,
    lift: (b) => `${f.number(b.slots)} gatherers climb down here.`,
    garden: (b) => `${f.number(b.slots)} gardeners grow food, wherever it neither freezes nor burns.`,
    kitchen: () => 'Meals take 2 food instead of 3. The beast gets more out of its food, too.',
    lodge: (b) => `${f.number(b.slots)} keepers feed, heal and calm the beast. It strikes a third more often.`,
    drum: () => 'Spares the beast, makes fighters of us all, and calls one more from every camp.',
    lookout: () => 'Sees farther. Gatherers are quicker, and no attack finds anybody outside.',
    deck: () => 'Carries a second level. The space below stays free.',
    altar: () => 'The beast is alive, so there is blood in it. Helps at once. Costs later.',
    guardhouse: (b) => `${f.number(b.slots)} guards with spears. They meet whoever climbs up.`,
    nest: (b) => `${f.number(b.slots)} archers. They shoot farther from a High Deck.`,
    ballista: () => 'One guard, one heavy bolt. For the big ones.',
    kettle: () => 'Burning pitch for whoever climbs up near it.',
  } satisfies Record<BuildingKind, (b: BuildingSpec) => string>,

  pace: { rest: 'Rest', slow: 'Slow', steady: 'Steady', fast: 'Hurry' } satisfies Record<Pace, string>,
  /** `more`: permille, at night or in the sun. */
  restGives: (more: number) =>
    `Now it gives ${f.percent(Math.abs(more))} ${more > 0 ? 'more' : 'less'} strength than usual.`,
  canRest: (time: string) => `You can rest about ${time} before the Frost is here.`,
  paceEffect: {
    rest: 'Strength comes back. So does the Frost.',
    slow: 'Spares strength. Gatherers can keep up, and so can the Frost.',
    steady: 'The pace it was born to. It leaves the Frost behind.',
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
    moods: ['Miserable', 'Grumpy', 'Calm', 'Content', 'Happy'],
    angry: 'Angry',
    /** While it bares its teeth without being angry with us. */
    goaded: 'Goaded',
    fights: 'Fighting',
    stillAngry: 'has not calmed down yet',
    about: {
      satiety: 'Falls with time, pace and load. Feed it, or let it graze: it does so while it rests where grass grows.',
      stamina: 'Falls while it walks, faster in a hurry, uphill or leaning. Rest brings it back.',
      health: 'Hunger, exhaustion, too much load and cold eat it away. At zero the beast dies.',
      mood: 'Follows from everything else. A bad mood turns into anger.',
      anger: 'When this is full, it shakes itself. Scratch it, feed it, and mend what troubles it.',
    },
    reasons: 'On its mind',
    feed: 'Feed',
    pet: 'Scratch',
    brace: 'Hold on!',
    release: 'Let go',
    feedAbout: 'Up to 12 food from the stores.',
    nothingToFeed: 'There is no food left.',
    petAbout: 'Behind the ear. Calms it and lifts its mood.',
    braceAbout: 'Everyone holds on. Shaking does far less harm, but all work stops.',
    allHold: 'All hold on, nobody works (X)',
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
    weather: ['likes this weather', 'hates this weather'],
  } satisfies Record<MoodCause, [string, string]>,

  misses,
  grudges,
  offences,

  wishes: {
    rest: 'Wants a rest',
    snack: 'Wants a treat',
    scratch: 'Wants a scratch',
    stroll: 'Wants a slow walk',
    horn: 'Wants to hear the horn',
  } satisfies Record<Wish, string>,
  /** While it lies there and has what it wanted. */
  wishGranted: 'A moment longer',
  wishHelp: {
    rest: 'Let it rest (Q) before the bar runs out.',
    snack: 'Feed it (F) before the bar runs out.',
    scratch: 'Scratch it (S) before the bar runs out.',
    stroll: 'Walk slowly (W) until the bar is full. Standing still does not count.',
    horn: 'Blow the horn (H). Whoever is down on the road comes home.',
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
    words: { bleed: 'Blood', goad: 'Goad', offer: 'Life' },
    broken: 'The altar is broken. Wood and builders mend it.',
    gone: 'The altar is gone, and with it the three deeds.',
    bleedGives: (food: number) => `${f.number(food)} food`,
    bleedTakes: (health: number) => `${f.percent(health)} health`,
    goadGives: (speed: number, ticks: number) => `${f.percent(speed - 1000)} pace, ${f.duration(ticks)}`,
    goadTakes: (health: number) => `${f.percent(health)} health`,
    takesLife: 'its life',
    kills: (beast: string) => `This will kill ${beast}.`,
    /** Before anything that kills it. Whoever does the same again means it. One line, or it is cut off in a fight. */
    killsAsk: (beast: string) => `This will kill ${beast}. Really?`,
    offerGives: 'calm, warmth or flesh',
    offerTakes: 'one of us',
    /** What there is no number for. */
    also: {
      bleed: 'It leaves a trail of blood on the road.',
      goad: 'It runs however tired it is, and trusts us less.',
      offer: 'It makes the beast redder than anything else.',
    },
  },

  burn: {
    name: 'Burn the road',
    /** Where there is no wood left. */
    with: (fuel: Fuel) => `Burn the road: ${theFuel(fuel)}`,
    fuel: (fuel: Fuel) => (fuel === 'chair' ? 'Good chair' : called(fuel)),
    instead: (fuel: Fuel) =>
      `Not enough wood. ${capital(theFuel(fuel))} goes into the fire${fuel === 'chair' ? '' : ': nothing we can spare stands nearer to the tail'}.`,
    /** The key asks first. */
    again: (fuel: Fuel) => `Not enough wood. L again, and ${theFuel(fuel)} goes into the fire.`,
    small: (ticks: number) =>
      `A small house is a small fire: it is down after ${f.duration(ticks)}, and the Frost does not fall back as far as from wood.`,
    about: 'A wall of fire behind us. The Frost shies back from it, and nobody comes through from behind.',
    wet: 'In the rain the Frost does not shy back as far.',
    holds: (count: number) => `It would hold up ${f.number(count)} of them now.`,
    dearer: (more: number) =>
      `The Frost gets used to it: every fire takes ${f.number(more)} more wood than the last one.`,
  },

  offering: {
    title: 'A life for the beast',
    who: 'Choose somebody',
    what: 'What for',
    boons: { calm: 'Calm', warmth: 'Warmth', flesh: 'Flesh' } satisfies Record<Boon, string>,
    effects: {
      calm: (facts, beast) => `${beast} forgets its anger. Nothing brings it back for ${f.duration(facts.calm_ticks)}.`,
      warmth: (_, __, warmth) => `The Frost falls back ${f.clock(warmth)}.`,
      flesh: (facts, beast) => `${beast} eats. ${f.percent(facts.flesh)} of its health and hunger are mended.`,
    } satisfies Record<Boon, (facts: DeedFacts, beast: string, warmth: number) => string>,
    freeHand: 'Builder',
    away: 'Down on the road.',
    /** What sets somebody apart. */
    traits: {
      bloom: 'In bloom, and would go to the wood in any case.',
      ill: 'Has the fever.',
      hurt: 'Wounded.',
      hopeless: 'Has no hope left.',
      friend: (name: string) => `Closest to ${name}.`,
      built: (count: number) => `Helped to build ${many(count, 'house', 'houses')}.`,
      brought: (amount: number) => `Has carried home ${f.number(amount)} goods.`,
      since: (leg: number) => `Here since stretch ${f.number(leg + 1)}.`,
    },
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

  war: {
    title: {
      hound: 'Pale Hounds!',
      reaver: 'Reavers!',
      archer: 'Archers!',
      butcher: 'A Butcher!',
      cart: 'A war cart!',
      crow: 'Gore crows!',
      troll: 'A crag troll!',
      wyrm: 'The ground is shaking!',
      hushed: 'They are awake!',
      ringer: 'The Ringer!',
      dry: 'The Dry are up!',
      host: 'Somebody hums!',
      heron: 'Herons!',
      old_heron: 'The Old Heron!',
    } satisfies Record<FoeKind, string>,
    /** What they are, for whoever has the time to ask. */
    about: {
      hound: 'They hunt whoever is on the road.',
      reaver: 'They climb up on hooks. Guards and pitch stop them.',
      archer: 'They stay below and shoot. An Archers’ Nest answers.',
      butcher: 'He goes for the legs of the beast. One blow is not enough.',
      cart: 'Its chains slow us down. A ballista bolt reaches it from everywhere.',
      crow: 'They steal food and go for the eyes.',
      troll: 'It throws rocks at the houses.',
      wyrm: 'It lies across the road and swallows whom it can reach. There is no way around it.',
      hushed: 'Blind, and in their nightgowns. They go to whoever is loud, and lose us when all is quiet.',
      ringer: 'The last night watchman. He strikes nobody, but his bell wakes the whole city.',
      dry: 'They stopped in the shade and stayed one more day. They drink what we have, and the light turns them to dust.',
      host: 'They lived here before us, and they are so glad to see us. They sit down beside somebody and put an arm around them. If one dies up here, it goes up in a cloud.',
      heron:
        'Robbers of the shore on stilts as high as masts. Their hooks fish in whatever stands highest: goods, roofs, and whoever is up there. Spears do not reach them, but they do not follow us into a deep.',
      old_heron:
        'She has done this for longer than anybody. Whoever her hook gets sits in the basket on her back, and some have been sitting there for a long time.',
    } satisfies Record<FoeKind, string>,
    /** All that can be seen of them in the dark, and what little can be said about it. */
    torches: (ahead: boolean) => (ahead ? 'Torches on the road ahead.' : 'Torches behind us.'),
    uncounted: 'Nobody can count them',
    uncountedAbout: 'In the dark only a scout on the Lookout can tell who they are, before they are close.',
    unknownAdvice: (armed: boolean) =>
      armed ? 'Wait until they come into the light.' : 'Whoever they are: call to arms (M).',
    scout: 'A scout of the Marrow Clan!',
    scoutAdvice: 'If he gets away, more will come.',
    /**
     * The one thing that helps now, with its key, because nobody looks for that
     * now. One line, also on small screens. `lies`: the beast is worn out. It does
     * not walk, and all it can do is kick and roar. `strong`: it could hurry for a
     * while without breaking down. `dark`: nothing turns anybody to dust. `chased`:
     * the Frost would be here if we rested until they are.
     */
    advice: (
      kind: FoeKind,
      facts: { armed: boolean; ahead: boolean; lies: boolean; strong: boolean; dark?: boolean; chased?: boolean },
    ): string => {
      const { armed, ahead, lies, strong, dark = false, chased = false } = facts;
      const kick = 'Kick (C) when they are at the forelegs.';
      // Nobody should fight these two.
      if (kind === 'hushed') return t.war.hush({ still: lies, holds: false, armed: false });
      if (kind === 'ringer') return t.war.answer(null);
      if (lies && kind === 'butcher') return kick;
      if (lies && kind !== 'hound' && kind !== 'crow')
        return armed ? 'Feed it (F), so that it gets up sooner.' : 'It can hardly help. Call to arms (M).';
      switch (kind) {
        case 'hound':
          return lies ? kick : 'Stomp (C) when they are at the forelegs.';
        case 'reaver':
          return armed ? 'Shake them off (G) once they climb.' : 'They climb up on hooks. Call to arms (M).';
        case 'archer':
          if (strong) return ahead ? 'Toss them (V), or hurry past (R).' : 'They shoot. Hurry (R) leaves them behind.';
          if (ahead) return 'Toss them (V) as you pass.';
          return armed ? 'They shoot. Roar (T) freezes them.' : 'They shoot. Call to arms (M).';
        case 'butcher':
          return 'He goes for the legs. Stomp (C), twice.';
        case 'cart':
          if (ahead) return 'Toss it (V) before its chains hold.';
          // Haste tears what holds already. Before that it only tires the beast.
          if (!armed) return 'It throws chains. Call to arms (M).';
          if (strong) return 'Once a chain holds, hurry (R).';
          return chased ? 'The Frost is close: walk on (E).' : 'Let it rest (Q) until they are here.';
        case 'crow':
          return 'Roar (T) when they are close.';
        case 'troll':
          return strong ? 'Toss it (V), or hurry past (R).' : 'Toss it (V) when it is close.';
        case 'dry':
          return t.war.thirst({ lies, still: true, dark, shaded: true, aboard: true, armed });
        case 'host':
          return t.war.hosts({ near: !ahead, arms: false, shakes: true, holds: false });
        case 'heron':
          return 'Stomp (C). The wave breaks their stilts.';
        case 'old_heron':
          return 'Stomp (C) twice, and her stilts break.';
        case 'wyrm':
          return 'Toss it (V) when it rears back.';
      }
    },
    /** The Hosts sit down among us and hold on to nothing but us. Whoever strikes them up here stands in a cloud. */
    hosts: ({
      near,
      arms,
      shakes,
      holds,
    }: {
      near: boolean;
      arms: boolean;
      shakes: boolean;
      holds: boolean;
    }): string => {
      if (!near) return 'Stomp (C) while they are down there.';
      if (arms) return 'Stand down (M). Up here they burst.';
      if (!shakes) return 'Do not fight them up here.';
      return holds ? 'Now shake them off (G).' : 'Hold on (X), then shake them off (G).';
    },
    /** The time follows. */
    shakesIn: 'Shake off in',
    tooCold: 'The Frost is close. Walk on (E)!',
    /** Those who only listen lose us once nobody moves. What is still missing for that. */
    hush: ({ still, holds, armed }: { still: boolean; holds: boolean; armed: boolean }): string => {
      if (armed) return 'It ends when nobody is left to wake.';
      if (!still) return holds ? 'Stand still (Q), too.' : 'Stand still (Q) and hold on (X).';
      return holds ? 'Nobody breathes.' : 'Now hold on (X).';
    },
    /**
     * Against those from the shade, who are up. By day the light does it, for whoever
     * gets there, and nobody follows us out of the shade. `aboard`: they are up here or
     * on their way up.
     */
    thirst: (facts: ThirstFacts): string => {
      const { lies, feeds, spent, still, dark, light, shaded, aboard, armed, runs, chased } = facts;
      if (runs) return 'Walk (E). They catch whoever runs.';
      if (!dark && !shaded) {
        if (aboard && chased && !lies) return `${still ? 'Walk (E)' : 'Walk on'}. The light gets them.`;
        if (aboard) return `${still || lies ? 'Stay' : 'Stop (Q)'} here. The light gets them.`;
        if (lies || (spent && still)) return 'The sun keeps them in the shade.';
        if (spent) return 'Rest (Q) before that shade.';
        return `${still ? 'Walk on (E).' : 'Keep walking.'} They are too slow.`;
      }
      if (lies || (dark && aboard)) {
        if (!armed && lies) return 'It cannot walk. Call to arms (M).';
        if (!armed) return `No sun${light ? ` for ${light}` : ' to help'}. Call to arms (M).`;
        if (lies) return feeds ? 'Feed it (F). It gets up sooner.' : 'Hold them off until it gets up.';
        return 'Shake them off (G).';
      }
      if (dark) return `${still ? 'Walk on (E).' : 'Keep walking.'} They fall behind.`;
      if (spent) return armed ? 'Too tired to walk. Hold them off.' : 'Too tired to walk. Call to arms (M).';
      return still ? 'Walk on (E), into the light.' : 'Keep walking, into the light.';
    },
    /** Until when, before the time. */
    outIn: 'Out of the shade in',
    lightIn: 'Light in',
    between: (count: number) => `${f.number(count)} between us`,
    goesToBed: 'They go back to bed.',
    /** He wakes, or he rings already. */
    watches: 'The Ringer is awake',
    /** While he rings nobody gets quiet. After that comes what is still missing against the others, if there are any. */
    answer: (others: { still: boolean; holds: boolean; armed: boolean } | null): string => {
      if (!others || others.armed || (others.still && others.holds)) return 'Answer him with the horn (H).';
      return `Horn (H) first, then ${others.still ? 'X' : others.holds ? 'Q' : 'Q and X'}.`;
    },
    /** Right before the border. */
    almostOut: 'Almost out.',
    /** Behind it. The time follows. */
    beyond: 'We are out.',
    /** Against those among the houses. */
    remedy: (armed: boolean, shakes: boolean) => {
      return armed ? (shakes ? 'Shake them off (G).' : '') : 'Call to arms (M).';
    },
    foes: (kind: FoeKind, count: number) => many(count, ...foes[kind]),
    ahead: 'On the road ahead',
    behind: 'From behind',
    /** With the first attack. */
    look: (ahead: boolean) => `Hold ${ahead ? 'D' : 'A'} to see them come.`,
    here: 'They are here',
    aboard: (count: number) => `${f.number(count)} up here`,
    climbing: (count: number) => `${f.number(count)} climbing`,
    below: (count: number) => `${f.number(count)} below`,
    far: (count: number) => `${f.number(count)} not here yet`,
    blows: { stomp: 'Stomp', toss: 'Toss', roar: 'Roar', shake_off: 'Shake off' },
    blowsAbout: {
      stomp: 'Crushes what is under the forelegs. Costs some strength.',
      toss: 'Flings away what stands before the head. Costs some strength.',
      roar: 'Crows scatter. People and hounds freeze for a few seconds. Costs some mood.',
      shake_off:
        'Throws climbers off, and tiles, and some of us. Hold on (X) first: then the town takes a third of the harm.',
    },
    /** What is left of them while the beast lies there worn out. */
    kick: 'Kick',
    lyingAbout: {
      stomp: 'Half as hard as a stomp, and only for those right at its forelegs. Costs some health.',
      roar: 'Hoarse now: it carries half as far. Costs some health.',
    },
    /** Why the others have to wait until then. */
    liesThere: 'Not while it lies there worn out.',
    hits: (count: number) => `Would hit ${f.number(count)} now.`,
    /** Not everybody who is up here lets go. */
    shakes: (count: number) => `Up to ${f.number(count)} would fall.`,
    arms: 'To arms!',
    inArms: 'In arms',
    standDown: 'Stand down',
    armsAbout: 'Builders and gatherers fight. Badly, but they fight.',
    standDownAbout: 'Everyone goes back to work.',
    /** At the spot of a blow that has hit nobody. */
    missed: 'Missed',
    wyrm: 'Carrion Wyrm',
    wyrmRears: 'Toss! (V)',
    wyrmComes: 'It is coming. Wait.',
    wyrmBelow: 'Stomp! (C)',
  },

  tales,
  endings,
  tale: {
    somebody: 'somebody',
    join: 'Join us',
    leave: 'Leaves us after that',
    frost: (ticks: number) => (ticks > 0 ? 'The Frost falls back' : 'The Frost comes nearer'),
    stands: 'We have to stop for it',
    odds: 'Chance that it goes well',
    risk: 'If it goes wrong',
    otherwise: (what: string) => `else ${what}`,
    nothing: 'costs nothing',
    gone: 'Not with us any more',
    later: 'For later',
    /** What it brings that is neither goods nor people. */
    gifts: {
      blades: () => 'sharper blades',
      forge: () => 'a forge aboard',
      healer: () => 'wounds heal faster',
      truce: (time) => `peace for ${time}`,
      fewer_foes: () => 'fewer foes next time',
      giants_help: () => 'giants help',
      foresight: () => 'fork foreseen',
      shorter_way: (time) => `${time} shorter way`,
      calf: () => 'a calf',
      quiet: () => 'an empty city',
      noise: () => 'loud',
      names: () => 'their names',
      nurse: () => 'a nurse for the sick',
      relief: () => 'the cough stays here',
      cool: () => 'no more heat',
      bloom: (_, count) => `${count > 0 ? f.number(count) : 'some'} in bloom`,
      feast: () => 'everybody eats',
      healed: (_, count) => (count > 0 ? `${f.number(count)} well again` : 'all well again'),
      beast_fed: () => 'the beast eats its fill',
      dream: (time) => `it walks as it likes: ${time}`,
      tide: () => 'every deep lets 10% more pass',
      chair: () => 'a very heavy chair',
      swell: () => 'a wave goes over us',
      lost: () => 'one of us stays there',
    } satisfies Record<Gift, (time: string, count: number) => string>,
    /** The beast pays with what it does not have. */
    perils: {
      collapse: (beast) => `${beast} would collapse`,
      death: (beast) => `${beast} would die of it`,
    } satisfies Record<Peril, (beast: string) => string>,
    perilAbout: 'It is too weak for this price.',
    /** What waits by the road, for whoever asks its sign on the belt. */
    there: (title: string, time: string) => `${title}. We are there in ${time}.`,
    /** Close by, and nothing we could give: what is missing for each answer. */
    lacks: (title: string, missing: readonly Goods[]) =>
      `${title}. Whoever stops there needs something to give. We are short of ${missing.map((lack) => f.goods(lack, goods)).join(', or of ')}.`,
    useless: (title: string) => `${title}. There is nothing we could do there now.`,
    fighting: (title: string) => `${title}. That has to wait until the fight is over.`,
    stopping: (title: string) => `${title}. We stop for it.`,
    noRoom: 'The stores are too full for it',
    room: (count: number) => `${f.number(count)} fit`,
    /** How it went, if anything was left to luck. */
    luck: {
      came_off: 'It went well.',
      failed: 'It went wrong.',
      open: 'How it ends, nobody knows yet.',
    } satisfies Record<Luck, string>,
    /** Why an answer cannot be given. On the card there is room for a short line only. */
    blocked: (reject: Reject, bed: BedToCome | null): string => {
      if (reject.why === 'no_beds') return bed ? `A bed is free soon: ${houseToCome(bed)}.` : 'No free bed.';
      if (reject.why === 'no_hands') return 'Nobody is free.';
      if (reject.why === 'no_lift') return 'No Rope Lift.';
      if (reject.why === 'nobody_to_offer') return 'Hardly anybody would be left.';
      return t.rejects(reject);
    },
    arrives: (time: string) => `Stop in ${time}`,
    /** On the plank of one that waits for an answer, and of one that is over. */
    decide: 'decide',
    ended: 'what came of it',
    endedAbout: 'It waits until all is quiet. Click to read it now.',
    passing: 'Way until it lies behind us',
    passes: (time: string) => `${time} until we are past it`,
    waits: 'As long as we stand here',
    callOff: 'Leave it',
    goOn: 'Go on',
  },

  legacy: {
    title: 'What we carry with us',
    blades: (count: number) => (count > 1 ? `Blades sharpened ${f.number(count)} times` : 'Sharper blades'),
    forge: (ticks: number) => (ticks > 0 ? `The forge is hot in ${f.duration(ticks)}` : 'A hot forge'),
    surgeon: (name: string) => `${name}, who heals twice as well`,
    truce: (ticks: number) => `The clan keeps its word for ${f.duration(ticks)}`,
    echo: 'Giants who will answer once',
    foresight: 'A dream of the next fork',
    calf: (health: string) => `A calf, ${health} well`,
  },

  demand: {
    title: (beast: string) => `${beast} wants a life!`,
    until: 'Until it takes one',
    /** It takes what nobody can give. */
    withoutAltar: {
      gone: 'The altar is gone. It will choose for itself.',
      broken: 'The altar is broken. It will choose for itself.',
      unfinished: 'The altar is not finished. It will choose for itself.',
    } satisfies Record<AltarTrouble, string>,
    onTheWay: (name: string) => `${name} is walking to the altar. It waits.`,
  },

  load: {
    balance: 'Balance',
    load: 'Load',
    front: (percent: string) => `${percent} front`,
    back: (percent: string) => `${percent} back`,
    even: 'even',
    about: 'Too much weight at the neck or the tail makes the beast lean. That costs pace, strength and mood.',
    weight: (weight: number, comfort: number) =>
      `${f.number(weight)} of ${f.number(comfort)} that it carries gladly. The stores weigh as well, stone most of all (I).`,
    tires: (permille: number) => `It tires ${f.percent(permille)} faster under a load like this.`,
    weak: (beast: string, comfort: number, weakness: number) =>
      `${beast} is weak and carries only ${f.number(comfort)} instead of ${f.number(Math.round((comfort * 100) / (1000 - weakness)) * 10)}.`,
  },

  stores: {
    title: 'Stores',
    space: 'Storage space',
    short: 'Space',
    lasts: (ticks: number) => `Lasts the people for ${f.clock(ticks)}.`,
    spaceAbout: 'What does not fit stays by the road. Goods weigh on the beast.',
    amount: (amount: number, good: Good) => f.amount(amount, goods[good]),
    about: {
      wood: 'Builds nearly everything, and mends it.',
      stone: 'For whatever has to last.',
      food: 'People and beast eat from it.',
      herbs: 'Keepers heal people and beast with them.',
    } satisfies Record<Good, string>,
    perMinute: (amount: string) => `${amount}/min`,
    weighs: (weight: number) => `weighs ${f.number(weight)}`,
    discard: (amount: number, good: Good) => `Throw ${f.amount(amount, goods[good])} overboard`,
    reserve: 'Keep food back for the people',
    reserveAbout: 'The keepers feed the beast only from what is above this.',
  },

  people: {
    title: 'People',
    count: people,
    beds: (count: number) => many(count, 'bed', 'beds'),
    bedsFor: (beds: number, count: number) => `${many(beds, 'bed', 'beds')} for ${people(count)}`,
    bedsAbout: 'Travelers only join us if a bed is free.',
    idle: (count: number) => `${f.number(count)} without a post`,
    idleAbout: 'They build, mend, put out fires and bury the dead. They only climb down when wood or food runs short.',
    /** The same in one word. `free` was taken for whoever could be sent down. */
    builders: (count: number) => many(count, 'builder', 'builders'),
    onGround: (count: number) => `${f.number(count)} on the ground`,
    spirit: 'Spirit',
    fed: 'Fed',
    rest: 'Rested',
    send: 'Send somebody',
    sendAbout: 'One of the builders goes there.',
    nobodyFree: 'Everyone has a task. Take somebody off another post.',
    /** In bloom one is no keeper. */
    nobodyFit: 'Whoever is free is in bloom, and sees nobody who needs anything.',
    allThere: 'Nobody else has room there.',
    recall: 'Take somebody off',
    recallAbout: 'One of them becomes a builder again.',
    where: {
      ground: 'down on the road',
      rope: 'on the rope',
      ladder: 'on a ladder',
      deck: 'up on a deck',
    } as Partial<Record<Place, string>>,
    hungry: 'hungry',
    starving: 'starving',
    /** What somebody has done for the town. */
    deeds: (brought: number, built: number) =>
      f.list(
        [
          brought > 0 && `brought home ${f.number(brought)} goods`,
          built > 0 && `helped to build ${many(built, 'thing', 'things')}`,
        ].filter((part) => part !== false),
      ),
    carrying: (amount: number, good: Good) => `carrying ${f.amount(amount, goods[good])}`,
    health: 'Health',
    friend: 'Closest to',
    joined: (leg: number) => `With us since stretch ${f.number(leg + 1)}`,
    dead: 'Those we lost',
    waiting: (count: number) => `${f.number(count)} unburied`,
    does: (name: string, doing: string) => `${name} is ${doing}`,
    hurt: (health: string) => `wounded, ${health}`,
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
    kneel: 'kneeling at the altar',
    fight: 'fighting',
    limp: 'limping',
    down: 'lying wounded',
    mourn: 'mourning',
    tend: 'kneeling beside somebody',
    bear: 'carrying one of the dead',
    cough: 'coughing',
    watch: 'sitting with somebody ill',
    hold: 'holding somebody',
    listen: 'listening to the wood',
    swim: 'swimming',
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
    armed: 'Armed and afraid.',
    ill: 'Ill.',
    bloom: 'Wants for nothing.',
  } satisfies Record<Thought, string>,

  building: {
    weight: (weight: number) => `Weighs ${f.number(weight)}`,
    condition: 'Condition',
    progress: 'Progress',
    workers: 'Working here',
    nobody: 'Nobody yet',
    more: 'More people',
    fewer: 'Fewer people',
    stands: 'It stands already. One is enough.',
    sleepers: 'Sleeping here',
    builders: 'Building it',
    menders: 'Mending it',
    sendHands: 'Send hands',
    sendHandsAbout: 'Calls somebody off a post, and back once everything stands.',
    stored: 'Holds',
    improving: 'Improving',
    /** What it is going to be. */
    becomes: (kind: BuildingKind) => {
      const { name } = improved[kind]!;
      return `Will be ${/^[AEIOU]/.test(name) ? 'an' : 'a'} ${name}`;
    },
    /** The sign above the door bears the name of one of our dead. */
    memory: (name: string, fate: string) => `Named after ${name}: ${fate}.`,
    move: 'Move',
    moveAbout: 'Costs nothing but time.',
    moveLater: 'Not as long as the scaffold stands.',
    demolish: 'Take down',
    refund: (refund: string) => (refund ? `Gives back ${refund}` : 'Gives nothing back'),
    sure: 'Really?',
    /** Nothing comes back. */
    sureOfNothing: 'Really? For nothing',
    running: 'All is well here',
  },

  /** On the button that makes something better of a building, and in its tip. */
  improve: {
    name: 'Improve',
    better: improved,
    /** It takes the wood out of the stores, but weighs more than before for good. */
    weight: (more: number, cost: Goods, now: number) =>
      `${f.number(more)} heavier for good. The ${f.goods(cost, goods)} for it weigh ${f.number(now)} already.`,
    /** `open`: it does its work meanwhile. */
    takes: (time: string | null, open: boolean) => {
      if (!time) return 'Nobody has time to build it now.';
      return open ? `Done in about ${time}. It holds meanwhile.` : `Closed for about ${time}.`;
    },
    leaves: (wood: number, fire: number) =>
      `Leaves ${f.number(wood)} wood. The next fire on the road takes ${f.number(fire)}.`,
    /** Why it has to wait. */
    waits: {
      fight: 'Not while they are upon us.',
      shakes: 'Not while the beast shakes.',
      worn: 'First it has to be whole. Builders put out fires and mend walls.',
      rope: 'Somebody still needs that rope. The horn (H) calls them home.',
    },
  },

  troubles: {
    unfinished: 'Not finished yet',
    damaged: 'Damaged. Needs wood and hands',
    no_workers: 'Stands still: nobody works here',
    no_food: 'Stands still: no food left',
    no_herbs: 'Stands still: no herbs left',
    stores_full: 'Stands still: the stores are full',
    too_cold: 'Stands still: too cold',
    barren: 'Stands still: nothing grows in heat or flying sand',
    bracing: 'Stands still: everyone is holding on',
    afraid: 'Stands still: the keepers do not dare to go near it',
    ill: 'Stands still: everybody who works here is ill',
    worn: 'Nobody mends it: no wood to spare. What the next fire on the road needs is left alone',
    hushed: 'Nobody mends it while somebody listens: a hammer is loud',
  } satisfies Record<Trouble, string>,

  site: {
    left: (amount: number, max: number, good: Good) => `${f.number(amount)} of ${f.number(max)} ${goods[good]}`,
    waiting: (count: number) => many(count, 'person waits', 'people wait'),
    nothingLeft: 'Nothing is left there.',
    nobodyLeft: 'Nobody is waiting there anymore.',
    busy: (count: number) => (count === 1 ? 'One of us is at it.' : `${f.number(count)} of us are at it.`),
    gone: 'We are past it.',
    late: 'Too late at this pace. Rest (Q), and they can still go.',
    beyond: 'Out of reach.',
    within: (time: string | null) => (time ? `Within reach for another ${time}.` : 'Within reach as long as we rest.'),
    comes: (time: string | null) => (time ? `Within reach in ${time}.` : 'We have to get closer first.'),
    /** `when`: a time, `now`, or nothing while the beast stands. */
    crew: (when: string | null, hands: number) => {
      const who = hands > 0 ? `A crew of ${f.number(hands)}` : 'A crew';
      return when === 'now'
        ? `${who} is getting ready.`
        : when
          ? `${who} goes down in ${when}.`
          : `${who} goes down when we get there.`;
    },
    climb: (when: string | null, beds: number, count: number, bed: BedToCome | null) => {
      const ready = bed && `the ${houseToCome(bed)}`;
      if (beds === 0 && ready) return `They wait for ${ready}.`;
      const who = beds < count ? `${f.number(beds)} of them` : 'They';
      const more = beds < count ? (ready ? ` More wait for ${ready}.` : ' There is no bed for more.') : '';
      return when === 'now'
        ? `${who} will climb up to us.${more}`
        : `${who} will climb up to us ${when ? `in ${when}` : 'when we get there'}.${more}`;
    },
    waits: 'Our crew waits for the fight to end.',
    hindrances: {
      no_lift: 'Nobody can go: there is no Rope Lift.',
      no_gatherers: 'Nobody can go: no gatherer works at the Rope Lift.',
      stores_full: 'Nobody goes: the stores are full.',
      plenty: 'Nobody goes: the last room in the stores is for what is short.',
      no_beds: 'Nobody can join us: there is no bed for them.',
      feared: 'Nobody climbs up to a beast like that.',
      danger: 'Nobody climbs down into a fight.',
      too_fast: 'We are too fast for anybody to climb down. Slow (W) or rest (Q).',
      rag: 'They see the yellow rag, and nobody climbs up.',
      heat: `It is too hot. Nobody climbs down above ${f.percent(HEAT_STEPS[3])}.`,
      deep: 'Nobody pushes off so close to a deep.',
      frost: 'Nobody climbs down into the Frost.',
    } satisfies Record<Exclude<Hindrance, 'no_hands'>, string>,
    /** What all the gatherers are doing instead. */
    absent: (list: readonly Absent[]) => {
      const groups = Map.groupBy(list, ({ why }) => why);
      if (list.length > 1 && groups.size === 1 && groups.has('brings')) return 'They are bringing a load home.';
      const parts = Object.entries(absences).flatMap(([why, [one, many]]) => {
        const names = groups.get(why as Absence)?.map(({ person }) => person.name) ?? [];
        return names.length > 0 ? [`${f.list(names)} ${names.length > 1 ? many : one}`] : [];
      });
      return `${parts.join(', ')}.`;
    },
    /** What helps when all the gatherers are busy, but not everybody else. */
    moreHands: (slots: number) =>
      `Builders only go when wood or food runs short. One more Rope Lift has room for ${f.number(slots)} gatherers.`,
    mark: 'Send a crew',
    invite: 'Take them in',
    unmark: 'Call it off',
    /** What is there shimmers, so it is not there. */
    shimmers: 'The air shimmers there.',
    /** Whoever gathers there wakes them. */
    wakes: (count: number) =>
      count === 1
        ? 'One of them lies beside it. Whoever gathers there wakes it.'
        : `${f.number(count)} of them lie beside it. Whoever gathers there wakes them.`,
    /** `risky`: the order is on its card. */
    byToken: (marked: boolean, risky: boolean) => {
      if (marked) return 'Right click: call it off';
      return risky ? 'Click: look at it first' : 'Click: send for it';
    },
  },

  belt: {
    title: 'The way ahead',
    frostBehind: (time: string) => `Frost ${time} behind`,
    /** Where every pixel counts. The tip says the rest. */
    frost: (time: string) => `Frost ${time}`,
    frostTrend: ['It falls back.', 'It keeps its distance.', 'It gains on us.'],
    frostHere: 'The Frost is here',
    frostAbout: 'For so long we could stand still before it is here.',
    legs: (leg: number, legs: number) => `Stretch ${f.number(leg)} of ${f.number(legs)}`,
    legsBriefly: (leg: number, legs: number) => `${f.number(leg)} of ${f.number(legs)}`,
    goal: (time: string) => `The Sunvale\n${time} at a steady pace`,
  },

  fork: {
    title: 'Which way?',
    arrives: (time: string) => `Fork in ${time}`,
    /** Only the hours that make a difference. The next stretch begins in them. */
    hours: { evening: ', at dusk', night: ', at night' } as Partial<Record<DayPart, string>>,
    hoursAbout: 'The next stretch begins in the dark. Whoever attacks us there is only a torch, but rest gives more.',
    ahead: 'Fork ahead',
    name: 'Fork',
    /** The beast's. Its name may be too long for that. */
    prefers: 'its choice',
    steep: (percent: string) => `steep, tires ${percent} more`,
    flat: 'flat',
    /** `grass`: permille of the best there is. */
    grass: (grass: number) => (grass < 500 ? 'Some grass' : 'Grass'),
    grassAbout: 'The beast grazes there by itself when it rests.',
    gain: (time: string) => `Frost +${time}`,
    gainAbout: 'The Frost has to go around, and falls so far behind.',
    known: (list: readonly Good[]) => `Known for ${f.list(list.map((good) => goods[good]))}`,
    signs: {
      smoke: 'Travelers',
      calm: 'Weaker attacks',
      crows: 'Stronger attacks',
      clouds: 'Clouds',
      no_hounds: 'No hounds',
    } satisfies Record<RoadSign, string>,
    /** What we see there, and what it means for us. */
    signsAbout: {
      smoke: 'We see the smoke of campfires. Travelers join us if a bed is free.',
      calm: 'We see no tracks and no crows. Whoever attacks us there is weaker than elsewhere.',
      crows: 'Crows circle over the road. Whoever attacks us there is stronger than elsewhere.',
      clouds: 'Clouds gather over that road. Somewhere on it the sky comes down to us.',
      no_hounds: 'The pack loses our scent there and turns back.',
    } satisfies Record<RoadSign, string>,
    yields: ['nothing', 'little', 'some', 'plenty'],
    unknown: 'A lookout would see more.',
    deserted: 'Your lookout stands empty.',
    chosen: 'Chosen',
    undecided: (beast: string) => `If nobody decides, ${beast} will.`,
    fold: 'Fold up',
  },

  build: {
    open: 'Build',
    title: 'What do you want to build?',
    groups: { live: 'To live', fight: 'To fight' },
    weighs: (weight: number) => `Weighs ${f.number(weight)}`,
    missing: (missing: string) => `Missing: ${missing}`,
    covers: (share: number) =>
      share > 1500
        ? 'Reaches far beyond the back.'
        : share >= 1000
          ? 'Reaches the whole back.'
          : `Reaches ${f.percent(share)} of the back.`,
    /** Shown in the picture while a post for a fight looks for its place. */
    hooks: 'They like to climb where the hooks hang.',
    crew: (count: number, job: Job) => many(count, jobs[job].task.toLowerCase(), jobs[job].plural.toLowerCase()),
    places: (width: number) => `Needs ${f.number(width)} places in a row`,
    /** `ground`: it cannot stand on a deck. */
    noRoom: (width: number, ground: boolean) =>
      `It needs ${f.words(width)} free places side by side${ground ? ' on the back' : ''}, and there are none.`,
    makeRoom: (ground: boolean) =>
      ground ? 'Move something up to a High Deck.' : 'Build a High Deck, or move something.',
    onHide: 'The altar must touch the hide.',
    choose: 'Find a spot on the back.',
    fits: 'It fits here.',
    /** `other`: who stands there already. */
    beside: (bond: Bond, other: House) => `Beside ${theHouse(other)}: ${bonds[bond].does}.`,
    neighbours: 'Good neighbours',
    /** What its weight costs, compared with what the load costs already. */
    tires: (then: number, now: number) =>
      `The beast tires ${f.percent(then)} faster${now < 10 ? '' : ` (now ${f.percent(now)})`}.`,
    place: 'Build here',
    placeMoved: 'Move here',
    cancel: 'Cancel',
    keys: 'Arrow keys move it, Enter builds, Esc cancels.',
  },

  /** What makes room for one more bed. */
  nextBed: {
    tent: 'Build one more Tent first (B).',
    improve: 'No ground is left for a Tent. Click a Tent or a House, and improve it.',
    deck: 'No ground is left for a Tent. A High Deck makes room (B).',
    house: 'No room is left for a Tent. Take one down, and build a House there (B).',
    nothing: 'No room is left. Something else has to be taken down first.',
  } satisfies Record<NextBed, string>,

  /** `bed`: what makes room for one more. */
  rejects: (reject: Reject, bed: NextBed = 'tent'): string => {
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
      case 'ground_only':
        return 'Only on the back itself, not on a deck.';
      case 'cannot_remove':
        return 'This has to stay.';
      case 'rope_in_use':
        return 'Somebody still needs that rope.';
      case 'not_ready':
        return 'Not before it stands whole and all is quiet.';
      case 'already_there':
        return 'One is enough for any town.';
      case 'out_of_reach':
        return 'Out of reach.';
      case 'no_lift':
        return 'That needs a Rope Lift. Build one first (B).';
      case 'no_beds':
        return `There is no bed for them. ${t.nextBed[bed]}`;
      case 'no_hands':
        return 'Nobody who could do that is free.';
      case 'nothing_to_heal':
        return 'There is nothing to heal. The beast is well.';
      case 'too_weak':
        return 'The beast would not survive that.';
      case 'too_tired':
        return 'The beast is too tired for that.';
      case 'no_shortcut':
        return 'The road is too short from here on.';
      case 'not_yet':
        return `Ready again in ${f.duration(reject.ticks)}.`;
      case 'no_fork':
        return 'There is no fork in sight.';
      case 'no_effect':
        return 'That would change nothing.';
      case 'no_altar':
        return 'That needs a Blood Altar.';
      case 'nothing_asked':
        return 'Nobody is asking.';
      case 'too_far_to_hear':
        return 'The watchman is still too far away to hear the horn.';
      case 'nobody_to_offer':
        return 'There is nobody left to give.';
      case 'nobody_ill':
        return 'Nobody is ill.';
      case 'nobody_hurt':
        return 'Nobody is ill or wounded.';
      case 'nothing_grows':
        return 'Nothing is left to cut there.';
      case 'feared':
        return 'Nobody climbs up to a beast like that.';
      case 'beast_unwilling':
        return 'The beast does not listen right now.';
    }
  },

  events,

  /**
   * What a shaking has done to the town: what flew off, who, and how many
   * buildings are cracked. `lost`: only how many, and `damaged`: `null`, for
   * whoever has not seen it begin.
   */
  shaken: (lost: readonly House[] | number, thrown: number, damaged: number | null): string => {
    const seen = typeof lost !== 'number';
    const long = seen && pieces(lost).length > MANY;
    const some = seen ? pieces(lost) : lost > 0 ? [many(lost, 'building', 'buildings')] : [];
    const off = long ? [buildingsOf(lost)] : some;
    if (thrown > 0) off.push(people(thrown));
    const cracked = !!damaged && `${many(damaged, 'building is', 'buildings are')} damaged.`;
    if (off.length > 0) {
      const all = long ? off.join(', and ') : f.list(off);
      return `Thrown off: ${all}.${cracked ? ` ${cracked}` : ''}`;
    }
    if (damaged === null) return 'It has stopped shaking.';
    return `It has stopped shaking. ${cracked || 'Nothing fell.'}`;
  },

  /** The same while there is danger, when one short line is all there is room for. */
  moreBriefly: (foes: readonly FoeCount[]): string =>
    `The others are here: ${f.number(foes.reduce((sum, { count }) => sum + count, 0))}`,
  shakenBriefly: (lost: number, thrown: number, damaged: number | null): string => {
    const cracked = damaged ? `, ${f.number(damaged)} damaged` : '';
    if (thrown > 0 && lost > 0) return `${f.number(thrown)} of us, ${many(lost, 'house', 'houses')} gone`;
    if (thrown > 0) return `${f.number(thrown)} thrown off${cracked}`;
    if (lost > 0) return `${many(lost, 'house', 'houses')} gone${cracked}`;
    if (damaged === null) return 'It has stopped shaking.';
    return damaged > 0 ? `${many(damaged, 'house', 'houses')} damaged` : 'Nothing fell.';
  },

  /** What is written across the sky. */
  sky: {
    raidOver: 'They are gone',
    /** They have only gone back to bed. */
    asleep: 'They sleep again',
    /** The first light has reached them, all at once. */
    dawn: 'Morning',
    sand: 'Only sand is left of them.',
    doors: 'Doors open along the street.',
    /** Of the first of them that has been slain. */
    nightgown: 'Nobody cheers.',
    /** He has not heard us. */
    relief: 'Behind him everybody breathes again.',
    seeks: 'He looks for us.',
    bell: 'He reaches for his bell.',
    watch: 'Somebody else has the watch.',
    /** Of the clan, which stays outside. */
    omen: 'That should have told us something.',
    wyrm: { title: 'The Carrion Wyrm is dead', line: 'It takes everybody a while to believe it.' },
    wyrmLeaves: {
      title: 'The Wyrm is gone',
      line: 'It has had enough of us, and digs on. Nobody believes that it is dead.',
    },
    /** After the arrival, back on the road. */
    onAgain: { title: 'Spring is gone.', line: 'Something white stands at the gate.' },
    /** After a burial. */
    mourners: (names: readonly string[]) => `${f.list(names)} stood by.`,
    giants: { title: 'The giants answer', line: 'Far away they call back. The attackers hear it, too, and run.' },
    /** `lost`: their names, or only how many. `whole`: nobody has died of anything else either. */
    toll: (
      { slain, stolen }: { slain: number; stolen: number },
      lost: readonly string[] | number,
      whole: boolean,
    ): string => {
      const theirs = slain > 0 ? f.number(slain) : null;
      let dead: string;
      if (typeof lost === 'number' ? lost === 0 : lost.length === 0) {
        dead = [theirs && `${theirs} of them ${slain === 1 ? 'is' : 'are'} dead.`, whole && 'We are all still here.']
          .filter(Boolean)
          .join(' ');
      } else if (typeof lost === 'number') dead = `We lost ${people(lost)}${theirs ? `, they lost ${theirs}` : ''}.`;
      else dead = `${f.list(lost)} ${lost.length === 1 ? 'is' : 'are'} dead.${theirs ? ` They lost ${theirs}.` : ''}`;
      return [dead, stolen > 0 && `They got away with ${f.number(stolen)} goods.`].filter(Boolean).join(' ');
    },
  },

  alerts: {
    beast_hungry: ({ beast }) => `${beast} is hungry`,
    beast_tired: ({ beast, rises }) => (rises > 0 ? `${beast} must rest: ${f.span(rises)}` : `${beast} is worn out`),
    beast_hurt: ({ beast }) => `${beast} is unwell`,
    beast_angry: ({ beast }) => `${beast} is angry`,
    leaning: ({ lean }) => (lean > 0 ? 'Too heavy at the front' : 'Too heavy at the back'),
    overloaded: () => 'Too much load',
    food_low: () => 'Food is running low',
    no_food: () => 'There is no food left',
    people_hungry: ({ person, count }) => `${somebody(person, count)} ${count > 1 ? 'are' : 'is'} hungry`,
    starving: ({ person, count }) => `${somebody(person, count)} ${count > 1 ? 'are' : 'is'} starving`,
    no_beds: () => 'Not enough beds',
    stores_full: () => 'The stores are full',
    frost_near: ({ worst }) => (worst ? 'The Frost is here' : 'The Frost is close'),
    falling_behind: ({ person, count }) => `${somebody(person, count)} ${count > 1 ? 'are' : 'is'} falling behind`,
    fork_soon: () => 'Fork ahead',
    no_builders: ({ building, count }) =>
      `Nobody has time to build${count === 1 && building ? `: ${called(building)}` : ''}`,
    hounds: () => 'Pale Hounds are here',
    demand: ({ beast }) => `${beast} wants a life`,
    attack: ({ aboard, hosts }) =>
      hosts ? `${many(aboard, 'Host sits', 'Hosts sit')} among us` : `${many(aboard, 'foe', 'foes')} among the houses`,
    fire: () => 'Fire!',
    chained: () => 'We are dragging a war cart',
    wounded: ({ person, count }) => `${somebody(person, count)} ${count > 1 ? 'are' : 'is'} badly wounded`,
    unburied: () => 'Our dead are still lying there',
    no_lift: ({ missing, lift }) => {
      if (lift === 'improving') return `The ${improved.lift!.name} is not finished`;
      if (lift !== 'gone') return lift === 'broken' ? 'The Rope Lift is broken' : 'The Rope Lift is not finished';
      const wanted = f.goods(missing, goods);
      return wanted ? `No Rope Lift, and ${wanted} missing` : 'No Rope Lift: nobody can climb down';
    },
    idle: ({ building, count }) =>
      count === 1 && building ? `Nobody works here: ${called(building)}` : `${f.number(count)} buildings stand still`,
    stirring: ({ awake, brief }) => (awake ? 'They are awake' : brief ? gauges.stir.warnsBriefly : gauges.stir.warns),
    ill: ({ fever: sick, person }) => (sick ? fever.alert(sick, person) : fever.name),
    heat: ({ beast, awake, brief, rises }) =>
      awake ? `${beast} lies in the sun: ${f.span(rises)}` : brief ? gauges.heat.warnsBriefly : gauges.heat.warns,
    trapped: ({ worst, brief }) => {
      const { ahead, inside, briefly } = gauges.heat.trapped;
      return brief ? briefly : worst ? inside : ahead;
    },
    caps: ({ building, brief }) => {
      const { caps, briefly } = gauges.bloom.worry;
      return brief || !building ? briefly : caps(theHouse(building));
    },
    edge: ({ edge, brief }) => {
      const { calls, soon, briefly } = gauges.bloom.edge;
      if (brief || !edge) return briefly(edge);
      return edge.calls === null ? calls(edge.count) : soon(edge.count, edge.calls);
    },
    deep: ({ deep, brief }) => {
      const { ahead, inside, briefly } = gauges.draft.worry;
      if (brief || !deep) return briefly(deep);
      return deep.time === null ? inside(deep) : ahead(deep);
    },
    swims: ({ person, swims, brief }) => {
      const { worry, briefly } = gauges.draft.swims;
      return brief || !person || !swims ? briefly : worry(person, swims);
    },
  } satisfies Record<AlertCode, (facts: AlertFacts) => string>,

  /** What brings a worn out beast to its feet sooner. */
  raise: (helps: readonly Help[]) =>
    helps.length > 0
      ? `${helps.map((help) => raising[help]).join(' ')} Then it gets up sooner.`
      : 'The beast gets its strength back now.',
  remedies: {
    beast_tired: 'Let it rest (Q) or walk slowly (W).',
    beast_hurt: 'It needs food, rest and less load. Keepers heal it with herbs.',
    beast_angry: 'Scratch it (S), feed it (F), and mend what troubles it.',
    leaning: 'Move something heavy, or build on the lighter side.',
    overloaded: 'Throw goods overboard (I) or take something down.',
    food_low: 'Send gatherers for food or build a Moss Garden.',
    no_food: 'Look for food by the road, or let the beast bleed for you.',
    people_hungry: 'They eat as soon as they get to the fire, if there is food.',
    starving: 'They need food at once, or they die.',
    stores_full: 'Click here to throw something overboard, or build a Storehouse.',
    frost_near: 'Walk faster, or burn the road (L).',
    falling_behind: 'Slow down (W) or stop (Q).',
    fork_soon: 'Choose a way, or the beast will.',
    no_builders: 'Everyone has a task. A click leads there: send hands.',
    hounds: 'Whoever is down there runs home. Stomp (C) when the pack is under the forelegs.',
    demand: 'Offer a life at the altar, or it takes one.',
    attack: 'Call to arms (M).',
    fire: 'Builders put it out before it jumps to the next house.',
    wounded: 'A bed heals slowly. Keepers with herbs heal quickly.',
    unburied: 'Builders carry them down. If nobody does, the crows come.',
    idle: 'A click opens it. Send somebody there.',
  } satisfies Record<
    Exclude<
      AlertCode,
      | 'no_lift'
      | 'beast_hungry'
      | 'stirring'
      | 'heat'
      | 'trapped'
      | 'chained'
      | 'no_beds'
      | 'ill'
      | 'caps'
      | 'edge'
      | 'deep'
      | 'swims'
    >,
    string
  >,
  /** `lasts`: the beast has the strength to hurry until the last chain is torn. `tears`: it is already at it. */
  unchain: ({ lasts, tears }: { lasts: boolean; tears: boolean }) => {
    if (lasts) return tears ? 'It tears at the chains.' : 'Hurry (R) tears its chains.';
    return tears ? 'Slow down (W), or it breaks down.' : 'It is too tired to tear them.';
  },
  unchainHands: 'Builders strike them off.',
  /** Rest only feeds it where something grows. `larder`: there is something in the stores. */
  feedIt: ({ larder, grazes }: { larder: boolean; grazes: boolean }) => {
    if (larder) return grazes ? 'Feed it (F), or rest here (Q): there is grass.' : 'Feed it (F).';
    return grazes ? 'Rest here (Q): there is grass.' : 'We have nothing to give it.';
  },

  /** For a tired beast in a deep, and while the wood calls. */
  tiredOnTheWay: 'Not here. Let it rest (Q) once we are out.',
  /** The same while the beast lies there worn out: it cannot be told to rest or to walk. */
  remediesLying: {
    beast_hurt: 'It needs food and less load. Keepers heal it with herbs.',
    falling_behind: 'They will catch up before the beast gets up.',
    hounds: 'Whoever is down there runs home. Kick (C) when the pack is at the forelegs.',
  } as Partial<Record<AlertCode, string>>,
  remediesLift: {
    gone: 'Build a new one. If wood is missing, take something down.',
    broken: 'Builders tie it together, even without wood.',
    unfinished: 'Nobody can climb down before that. Builders see to it.',
    improving: 'Builders are at it. Nobody can climb down before that.',
  } satisfies Record<LiftState, string>,

  bristling: {
    title: (beast: string) => `${beast} is about to shake!`,
    calmAbout: 'Scratching and feeding lower its anger. Enough of it, and nothing happens.',
    holding: 'Everyone is holding on.',
  },

  hints: {
    site: {
      title: 'Something lies ahead',
      text: 'Click the wooden token on the belt above, or the place itself. Gatherers climb down and fetch it.',
    },
    fork: {
      title: 'The road forks',
      text: 'Compare the two and click one. You can change your mind until the signpost.',
    },
    tilt: {
      title: 'The load is uneven',
      text: 'See the balance at the bottom. Build on the lighter side, or move something heavy.',
    },
    row: {
      title: 'The back is short',
      text: 'Build side by side. A gap of one column is too narrow for anything.',
    },
    improve: {
      title: 'No room, but wood',
      text: 'Click a Tent or a House and improve it. More beds on the same ground, and a name above the door.',
    },
    hands: {
      title: 'Not enough hands',
      text: 'Whoever has a job does not build, and a new house stands empty until somebody is sent there. The line on the left leads to it: click it, and send hands with +, or take them off elsewhere with −.',
    },
    lookout: {
      title: 'Your lookout stands empty',
      text: 'A scout up there sees places and forks much earlier. Click the lookout and send somebody.',
    },
    close: {
      title: 'The Frost has caught up',
      text: 'From now on every stop costs more than it gives. Walk at a steady pace (E), and rest again once it is minutes behind us.',
    },
    laden: {
      title: 'The stores weigh as well',
      text: 'A load like this wears the beast out, and stone is the heaviest of all. Build with it, or throw overboard what nobody needs (I).',
    },
    worn: {
      title: 'It cannot go on',
      text: 'It lies there until some of its strength is back. Feed it (F) and scratch it (S), then it gets up sooner. Whoever rests in time never sees this.',
    },
    weak: {
      title: 'Tired, it carries less',
      text: 'The same load weighs more on a weak beast. Let it rest (Q) and feed it (F) before you build on.',
    },
    herbs: {
      title: 'Somebody is wounded',
      text: 'Herbs heal quickly, but only a keeper can use them. Build a Keepers’ Lodge and keep some.',
    },
    burn: {
      title: 'Wood burns',
      text: 'Set the road behind us on fire (L). The Frost shies back, and nobody comes through from behind.',
    },
    hunger: {
      title: 'The beast is hungry',
      text: 'Press F to feed it from the stores. It eats what the people eat. Where grass grows it grazes by itself while it rests.',
    },
    ear: {
      title: 'The city is listening',
      text: 'The ear below the belt tells how much it hears of us. Walk softly (W), or stand still (Q). Whoever wakes nobody is thanked at the border.',
    },
    walker: {
      title: 'A sleepwalker',
      text: 'He means no harm. Softly (W), or stand still (Q) until he is past, and he goes back to bed. An axe or a pick beside him wakes him, too.',
    },
    hush: {
      title: 'If they get up, do not fight',
      text: 'They are blind. Stand still (Q) and hold on (X) together, and they lose us.',
    },
    heat: {
      title: 'The sun is on us',
      text: 'The number below the belt tells how hot it is. Out here a rest is worth next to nothing. The dark strips on the belt are shade: rest there (Q), and nowhere else.',
    },
    shade: {
      title: 'Somebody lies in the shade',
      text: 'Walk by (E), and they stay under their mounds. Hooves that run wake them, and so does whoever stands there for long. If they get up, walk on (E): the light turns them to dust.',
    },
    dunes: {
      title: 'Night in the dunes',
      text: 'It is cool, and every step is light. But nothing keeps them in the shade now. Walk on (E): whoever walks leaves them behind. The morning sweeps them away.',
    },
    mirage: {
      title: 'Not everything here is there',
      text: 'What shimmers is only hot air, and whoever climbs down for it brings back sand. What does not shimmer is always real.',
    },
    wish: {
      title: 'The beast wants something',
      text: 'Grant it while it is shown at the top left. It remembers for a while.',
    },
    night: {
      title: 'Night is coming',
      text: 'Let the beast sleep while it is dark (Q), as long as the Frost is minutes behind. It gains more than by day, and a night without sleep makes every step harder. Whoever attacks us in the dark is only a torch.',
    },
    storm: {
      title: 'A storm comes down the road',
      text: 'Its gusts tear at High Decks, and at whoever hangs on a rope. The line on the left counts down to each: hold on (X) before it comes.',
    },
    fever: {
      title: 'Somebody coughs',
      text: 'It goes from one to the next. Click a Tent or a House and hang the yellow rag there: the sick move in, and nobody else catches it from them. Keepers with herbs help, too, the sooner the better.',
    },
    caps: {
      title: 'Something grows on our roofs',
      text: 'Free hands cut it as soon as it is ripe, and it is a meal. A click on a cap sends whoever is next to it. Forgotten, it bursts, and makes whoever stands there very happy.',
    },
    bloom: {
      title: 'Somebody is in bloom',
      text: 'They want for nothing: no food, no sleep, and they work faster. They do not fight, though. At its edge the wood will call them. Then hold on (X), and do not stop.',
    },
    deep: {
      title: 'A deep lies ahead',
      text: 'It weighs us: what is above its mark the waves take from everything that stands low. Throw something overboard (I), wait for the ebb (Q), or keep your goods on a high deck. In there hold on (X), and do not stop.',
    },
    heron: {
      title: 'Robbers on stilts',
      text: 'Their hooks reach whatever stands highest. No spear gets at them, but a stomp (C) makes a wave that breaks their stilts, and they do not follow us into a deep.',
    },
    behind: {
      title: 'Somebody cannot keep up',
      text: 'Whoever is on the ground has to catch up with the beast. Slow down (W) or stop (Q) and everyone will make it.',
    },
  },
  understood: 'Got it',

  /** The first steps, told by somebody who has seen a few journeys: what to do, and why. */
  steps: {
    count: (at: number, of: number) => `First steps, ${f.number(at)} of ${f.number(of)}. Everything else: F1`,
    skip: 'I know the way',
    skipAbout: 'No more first steps. The settings bring them back.',
    /** Once it has been done. */
    done: {
      gather: 'They are on their way.',
      rest: 'It stands, and they have time.',
      on: 'And on we go.',
      tent: 'They have begun. It takes them a moment.',
      beast: 'It hums. You can feel it up to the last roof.',
      people: 'They have seen our rope.',
      watch: 'Whoever comes now is expected.',
    },
    gather: [
      'Something for tonight',
      'What we eat and what we build with lies by the road. Click the token up on the belt, and a crew climbs down to it.',
    ],
    rest: [
      'They are down there now',
      'They have to be back before we are out of reach. The Frost is still minutes behind us, so let the beast rest (Q) until they have what they came for.',
    ],
    on: [
      'Not a moment longer',
      'While we rest, the Frost walks. At a steady pace (E) we leave it behind again. Rest while it is minutes away, and never once it is close.',
    ],
    tent: (homeless: number, { building, placing }: { building: boolean; placing: boolean }) => [
      homeless > 0
        ? `${homeless === 1 ? 'One of us has' : `${capital(f.words(homeless))} of us have`} no bed`
        : 'A bed for whoever joins us',
      placing
        ? 'Move the mouse along the back. The beam below shows what the weight does, and the lighter side is the better one. Click, and they begin.'
        : building
          ? 'Take the Tent. The number on it is the wood it costs.'
          : 'Whoever sleeps badly walks away one day. Open the buildings (B) and take a Tent.',
    ],
    beast: (beast: string) => [
      `${beast} carries all of this`,
      'Scratch it (S) now and then, and feed it (F) before it is hungry. An angry beast shakes itself, and us with it.',
    ],
    people: (room: boolean, { building, placing }: { building: boolean; placing: boolean }) => [
      'Somebody waits by the road',
      room
        ? 'There is a bed for them. Click them up on the belt, and they climb up to us. Every hand gathers, builds or keeps watch.'
        : placing
          ? 'Right beside another one is best: the back is short, and a gap is lost. Keep an eye on the beam.'
          : building
            ? 'Another Tent, and they have a bed.'
            : 'Nobody comes along who has no bed with us. Open the buildings (B): one more Tent.',
    ],
    /** Instead of the building they speak of, once the back is full. */
    deck: ({ building, placing }: { building: boolean; placing: boolean }) =>
      placing
        ? 'It stands over what is there already. On top of it there is room again.'
        : building
          ? 'There is no room left for it down here. A High Deck carries a second floor: take that first.'
          : 'There is no room left for it on the back. Open the buildings (B): a High Deck carries a second floor.',
    watch: ({ building, placing }: { building: boolean; placing: boolean }) => [
      'From here on they come for what we have',
      placing
        ? 'This one weighs something, too. Keep an eye on the beam.'
        : building
          ? 'A Guardhouse stands up to whoever climbs. An Archers’ Nest shoots at them before that.'
          : 'So far nobody has minded us. Open the buildings (B): what keeps others off has a page of its own.',
    ],
    /** `left`: stretches, this one included. */
    end: (left: number) => [
      'The rest the road will teach you',
      `${capital(f.words(left))} ${left === 1 ? 'stretch' : 'stretches'} to the Sunvale, and the Frost never sleeps. Space stops the time: look around then, and build. The short guide knows everything else (F1).`,
    ],
  },

  time: {
    pause: 'Pause',
    paused: 'Paused',
    speed: (speed: number) => `${f.number(speed)}× speed`,
    elapsed: (time: string) => `${time} on the way`,
    menu: 'Menu',
    sound: 'Sound on',
    silence: 'Sound off',
  },
  horn: 'Blow the horn',
  hornAbout: 'Calls everyone on the ground home at once.',
  hornRelieves: 'It is the old sign: somebody else has the watch.',
  nobodyDown: 'Nobody is on the ground.',

  common: {
    close: 'Close',
    messages: 'Messages',
    bringUp: 'Click to look at it',
    space: 'Space',
  },

  loading: 'The beast is waking up …',
  loadingFailed: 'The game could not start. The browser has to allow WebGL 2 and WebAssembly.',

  cramped: {
    title: 'The beast needs more room',
    about: 'It waits until this window is larger.',
  },

  broken: {
    title: 'The picture broke',
    about: 'Reload the page, your journey is saved.',
    aboutTitle: 'Reload the page.',
    reload: 'Reload',
  },

  opening: {
    title: 'The Migration of',
    line: 'Autumn is over. The Sunvale is eight stretches away, and the Frost has our scent.',
    skip: 'Any key to begin',
  },
  finale: {
    arrived: (beast, alive) => [
      'The Sunvale',
      alive.length === 1
        ? `${beast} lies down in the grass. ${alive[0]} climbs down alone.`
        : alive.length <= FEW
          ? `${beast} lies down in the grass. It is very quiet on its back.`
          : `${beast} lies down in the grass. Tomorrow nobody has to move on.`,
    ],
    arrived_red: () => ['The Sunvale', 'The birds have stopped.'],
    beast_died: (beast) => [beast, 'It does not get up again.'],
    abandoned: (beast) => ['Nobody', `${beast} walks on for a while. It was never told to stop.`],
  } satisfies Record<OutcomeKind, (beast: string, alive: readonly string[]) => [title: string, line: string]>,
  legTitle: (biome: Biome) => `The ${lands[biome].name}`,

  title: {
    continue: (beast: string) => `Continue with ${beast}`,
    /** After a defeat. */
    takeUp: (beast: string, leg: number) => `Take up the trail with ${beast}, stretch ${f.number(leg)}`,
    continueAbout: (leg: number, count: number) => `Stretch ${f.number(leg)}, ${people(count)}`,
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
    kept: (count: number) =>
      `The last ${f.number(count)} journeys and the last ${f.number(count)} finished ones are kept by themselves, your own saves for good.`,
    stretch: (leg: number) => `Stretch ${f.number(leg)}`,
    start: (leg: number) => `Start of stretch ${f.number(leg)}`,
    nameNew: 'Name for the new save',
    saveNew: 'Save as new',
    load: 'Load',
    rename: 'Rename',
    renameDone: 'Keep this name',
    export: 'Save as file',
    import: 'Open a file',
    remove: 'Delete',
    removeSure: 'Really delete',
    removeNot: 'Keep it',
    loadAbout: 'Your present journey is saved first. It stays in this list.',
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
      apart: 'This journey goes on in another tab, too. Both are kept.',
    } satisfies Record<SaveError, string>,
  },

  settings: {
    title: 'Settings',
    sound: 'Sound',
    sounds: { on: 'On', off: 'Off' },
    buses: { music: 'Music', world: 'World', ui: 'Interface' },
    danger: 'When danger comes',
    dangers: { slow: 'Slow down to 1×', keep: 'Keep the speed' },
    motion: 'Motion',
    motions: { system: 'Same as system', full: 'Full motion', calm: 'Less motion' },
    motionAbout: 'Less motion: no swaying, no shaking picture, no fades.',
    zoom: 'Distance to the beast',
    zooms: { far: 'Further away', fit: 'Normal', near: 'Closer' },
    hints: 'First steps and hints',
    hintsAgain: 'Show them again',
    hintsReset: 'All of them will come again.',
  },

  guide: {
    title: 'Short guide',
    /** Title and text of each part. */
    parts: (people: number, beast: number) => ({
      goal: [
        'The goal',
        'Bring your beast to the Sunvale before the Frost catches up. Eight stretches lie ahead. Each one gives points, so does everybody alive, and all that arrives with you. A lost journey counts, too.',
      ],
      looking: [
        'Looking around',
        'Hold A to look back and D to look ahead, or drag the picture. Danger comes from there. The mouse wheel changes the distance.',
      ],
      gathering: [
        'Gathering',
        'Click a place by the road. The flag means that a crew climbs down a Rope Lift there. They only go if they can catch up again: walk slowly (W) or rest (Q). Travelers join us if a bed is free.',
      ],
      food: [
        'Food',
        `Ten people eat about ${f.number(people)} food a minute, a walking beast about ${f.number(beast)}. Gatherers and Moss Gardens bring it in. At rest the beast grazes where grass grows.`,
      ],
      building: [
        'Building',
        'The back is short: build side by side, then on High Decks above. Whoever has no post is a builder. Some of what stands can be improved once, and then it bears a name. Everything weighs something. Spread it evenly, or the beast leans and tires. The weaker it is, the less it carries.',
      ],
      lands: [
        'The lands',
        [
          'The words in the sky say what others did wrong there, and a number below the belt how close we are to it.',
          ...Object.values(lands).flatMap(({ rule }) => rule ?? []),
        ].join('\n'),
      ],
      sky: [
        'Night and weather',
        'The sign beside your time tells the hour. Rest when it gets dark: the beast sleeps, and somebody tells a story. Weather comes down the road towards us, you see it on the belt: hurry through, or let it pass. Hold on (X) in a gust.',
      ],
      beast: [
        'The beast',
        'It needs food, rest and a kind hand. The top left tells what troubles it. When it is angry, it shakes itself and throws buildings off.',
      ],
      frost: [
        'The Frost',
        'It never sleeps. Below the belt you read how far behind it is. When it comes close, burn the road (L): that throws it back and holds up whoever follows. Each fire on a stretch costs more wood.',
      ],
      attackers: [
        'Attackers',
        'A horn and a red pennant announce them. The number on a blow says how many it hits right now. Guards, archers, pitch and a ballista help, and weigh something.',
      ],
      dead: [
        'The wounded and the dead',
        'The wounded need beds, and keepers with herbs. The dead want to be carried down to the road. Every name is written in a book.',
      ],
      fever: [
        'The fever',
        'Some travelers cough, and you can tell before you call them. The fever goes from one to the next, and nobody gets well alone. A yellow rag on a Tent or a House keeps the sick apart until it is over. At the first cough one herb is enough, later it takes many.',
      ],
      tales: [
        'By the road',
        'Now and then something asks for a decision. Price and chance stand next to the answers. The rest shows later.',
      ],
      red: [
        'The Red Way',
        'At a Blood Altar the beast gives blood for food, pain for haste. A life brings calm, warmth or healing. All of it costs health or people, and makes the beast redder: stronger, and greedy for more.',
      ],
    }),
    keysTitle: 'Keys',
    keys: {
      pause: 'Pause',
      speed: 'Game speed, or an answer',
      pace: 'Rest, slow, steady, hurry',
      look: 'Look back and ahead',
      feed: 'Feed, scratch',
      horn: 'Horn: everyone home',
      brace: 'Hold on!',
      blows: 'Stomp, toss, roar, shake off',
      arms: 'To arms!',
      burn: 'Burn the road',
      build: 'Build',
      lists: 'Stores, people',
      walk: 'Buildings one by one',
      back: 'Back or menu',
      guide: 'This guide',
      sound: 'Sound on or off',
    },
    arrows: 'Arrows',
  },

  book: {
    title: 'The Book of Names',
    arrived: 'arrived',
    left: 'was there at the end',
    fates: {
      shaken: 'thrown off',
      left_behind: 'left behind',
      starved: 'starved',
      frozen: 'froze',
      gave_up: 'walked away',
      fell: 'fell',
      offered: 'given at the altar',
      devoured: 'taken by the beast',
      torn: 'torn by hounds',
      slain: 'cut down',
      shot: 'shot',
      crushed: 'crushed by a boulder',
      burnt: 'burned',
      pecked: 'killed by crows',
      swallowed: 'swallowed by the Wyrm',
      given: 'given to the clan',
      turned: 'joined the clan',
      fever: 'died of the fever',
      went_alone: 'went alone, so that nobody else would catch it',
      nursed: 'stayed with the sister',
      came_in_spring: 'came over the pass in spring',
      stayed: 'stayed behind',
      drowned: 'drowned',
      taken: 'carried off by the Herons',
    } satisfies Record<Loss, string>,
    /** What became of somebody. `book`: all the names, among them that of whoever they have gone to. */
    fate: ({ fate, to, leg }: Named, book: readonly Named[]): string => {
      const other = book.find(({ id }) => id === to);
      const how = other ? wentTo(t.book.name(other)) : t.book.fates[fate!];
      return `${how}, stretch ${f.number(leg + 1)}`;
    },
    name: ({ name, sold }: Pick<Named, 'name' | 'sold'>): string => (sold ? t.book.sold : name),
    deeds: deedsOfTheRoad,
    calves: {
      calf_dies: 'It was killed beside us.',
      calf_lost: 'It could not keep up with us.',
      calf_parts: 'It found its mother.',
    } as Partial<Record<Aftermath, string>>,
    noTrade: 'builder',
    /** Where a name was that we have sold. */
    sold: 'a name that we sold',
    carried: (count: number) => `And ${f.number(count)} from the ${lands.ruins.name}, whose names we carried.`,
  },

  end: {
    headline: {
      arrived: 'The Sunvale',
      beast_died: (beast: string) => `Farewell, ${beast}`,
      abandoned: 'The back is empty',
      arrived_red: 'The Red Colossus',
    },
    /** How it came to this, in a few sentences. */
    story: (
      { kind, cause, leaves, record }: Outcome,
      beast: string,
      leg: number,
      houses: readonly House[],
    ): string[] => {
      const alive = record.book.filter((named) => !named.fate).map((named) => named.name);
      const taken = [
        record.offered > 0 && `was given ${many(record.offered, 'life', 'lives')}`,
        record.devoured > 0 && `took ${many(record.devoured, 'life', 'lives')} by itself`,
      ].filter((part) => part !== false);
      return [
        cause ? causes[cause](beast, f.number(leg)) : arrival(kind, beast, alive, leaves),
        lessons(cause, record, cause ? leg - 2 : leg - 1),
        kind !== 'beast_died' || alive.length === 0
          ? ''
          : alive.length === 1
            ? `${alive[0]} goes on alone, on foot, and tells its story.`
            : `${people(alive.length)} go on, on foot, and tell its story.`,
        record.wyrms > 0 ? 'The Carrion Wyrm lies dead by the road.' : '',
        ...record.tales.filter((ending) => GREAT.has(ending)).map((ending) => deedsOfTheRoad[ending]),
        inSpring(record.book),
        houses.length > 0 ? signs(houses, record.book, cause === null) : '',
        taken.length > 0 ? `${beast} ${f.list(taken)}.` : '',
      ].filter(Boolean);
    },
    /** The last word has whoever came towards us on the sled. */
    returned: (name: string) => `“I came in spring,” says ${name} at the gate. “There was nobody here.”`,
    help: ({ cause, record }: Outcome): string =>
      cause === 'nobody_left' ? helpForPeople(record.book) : cause ? help[cause] : '',
    leaves: (count: number) => `${f.number(count)} of 3 leaves`,
    nextLeaf: (points: number) => `${f.number(points)} points short of the next leaf.`,
    score: (score: number) => `${f.number(score)} points`,
    onTheWay: 'On the way',
    /** What gave points. `count` is already in words. */
    merits: {
      stretches: (count) => `${count} behind us`,
      people: (count) => `${count} alive`,
      beast: (count, beast) => `${beast}, ${count} well`,
      town: (count) => `${count} brought along`,
      goods: (count) => `Goods weighing ${count}`,
      lead: (count) => `The Frost, ${count} behind`,
      encounters: (count) => `${count} by the road`,
      wishes: (count) => `${count} granted`,
      raids: (count) => `${count} survived`,
      wyrm: (count) => `${count} slain`,
      earlier: (count) => `Reached the Sunvale ${count} before`,
    } satisfies Record<Merit, (count: string, beast: string) => string>,
    counts: {
      stretches: (count) => many(count, 'stretch', 'stretches'),
      people,
      beast: (count) => f.percent(count),
      town: (count) => many(count, 'building', 'buildings'),
      goods: (count) => f.number(count),
      lead: (count) => f.clock(count),
      encounters: (count) => many(count, 'decision', 'decisions'),
      wishes: (count) => many(count, 'wish', 'wishes'),
      raids: (count) => many(count, 'attack', 'attacks'),
      wyrm: (count) => many(count, 'Carrion Wyrm', 'Carrion Wyrms'),
      earlier: (count) => (count === 1 ? 'once' : `${f.number(count)} times`),
    } satisfies Record<Merit, (count: number) => string>,
    facts: {
      time: 'Time',
      distance: 'Distance',
      joined: 'Joined',
      peopleLost: 'People lost',
      built: 'Built',
      buildingsLost: 'Buildings lost',
      gathered: 'Gathered',
      shakes: 'Times shaken',
      slain: 'Foes slain',
      hounds: 'Hounds crushed',
      buried: 'Buried by the road',
      bled: 'Blood let',
      goaded: 'Times goaded',
      offered: 'Lives given',
      devoured: 'Lives taken',
    },
    takeUp: (leg: number) => `Take up the trail at stretch ${f.number(leg)}`,
    orAt: (leg: number) => `Or at stretch ${f.number(leg)}`,
    steps: (units: number) => `${f.number(units)} paces`,
    travelOn: 'Travel on',
    harder: 'The road goes on. It gets harder.',
    travelOnAbout:
      'Everybody comes along, and so do the houses. After a winter in the valley all are well, and the stores are not empty. The points add up.',
    again: 'New journey',
    home: 'Title screen',
  },
};
