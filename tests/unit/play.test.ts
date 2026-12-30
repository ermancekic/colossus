/** Who may speak when in the play view: one card, the speed, the messages, the big words, the digits. */
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Observable } from '../../web/src/game/observable';
import type { Alert, Event, Hud } from '../../web/src/generated/types';
import type { GameSession, Speed } from '../../web/src/sim/contract';
import { Tempo } from '../../web/src/ui/play/caution';
import { isWarnedOf, Messages, newsOf } from '../../web/src/ui/play/messages';
import { Listening } from '../../web/src/ui/play/keys';
import { keysIn } from '../../web/src/ui/parts/Keyed';
import { ROOM, Sky } from '../../web/src/ui/play/sky';
import { fightersOf, fireAt, isFight, roomForFight } from '../../web/src/ui/play/War';
import { CLAIMS, foldedOf, forkWaits, givesWay, share, tokenIsEnough, type Hands } from '../../web/src/ui/play/slot';
import { adviceOf, callsOf, deafTo, losesUsIn } from '../../web/src/ui/play/Hush';
import type { Told } from '../../web/src/ui/play/told';
import { speakerOf } from '../../web/src/ui/play/Voice';
import { t } from '../../web/src/i18n';

beforeEach(() => void vi.useFakeTimers());
afterEach(() => void vi.useRealTimers());

type Raid = NonNullable<Hud['war']['coming']>;
const RAID: Raid = { foes: [{ kind: 'reaver', count: 3 }], ahead: false, scout: false, ticks: 200, known: true };
const PEACE = {
  beast: { motion: 'walking', demand: null, stage: 0 },
  people: { count: 6, beds: 6, idle: 0, taken: [] },
  alerts: [],
  hounds: { count: 0, coming: null },
  war: { coming: null, here: [], wyrm: null, aboard: 0, climbing: 0, on_ground: 0 },
  encounter: null,
  sky: { part: 'day', left: 900, sleeps: 0, night: 0, weather: null, effects: [], circle: null },
  load: { sway: 0 },
};

/** A session that passes on what a test tells it. */
function fakeGame(speed: Speed = 1) {
  const listeners = new Set<(events: readonly Event[]) => void>();
  const hud = new Observable(PEACE as unknown as Hud);
  const session = {
    beastName: 'Bramble',
    hud,
    speed: new Observable<Speed>(speed),
    setSpeed: (next: Speed) => (session.speed as Observable<Speed>).set(next),
    onEvents: (listener: (events: readonly Event[]) => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  } as unknown as GameSession;
  return {
    session,
    emit: (...events: Event[]) => listeners.forEach((listener) => listener(events)),
    tell: (changes: object) => hud.set({ ...PEACE, ...changes } as unknown as Hud),
  };
}

// ----------------------------------------------------------------- slot

test('one card at a time, the most urgent first, and everything else waits as a chip', () => {
  const all = Object.fromEntries(CLAIMS.map((claim) => [claim, true]));
  expect(share(all, {}, null)).toEqual({ card: 'demand', chips: ['shaking', 'raid', 'tale', 'fork', 'ending'] });
  expect(share({ fork: true, tale: true }, {}, null)).toEqual({ card: 'tale', chips: ['fork'] });
  // Folded, it is still there, and a hint may have the place.
  expect(share({ fork: true, hint: true }, { fork: true }, null)).toEqual({ card: 'hint', chips: ['fork'] });
  expect(share({}, {}, 'fork')).toEqual({ card: null, chips: [] });
});

test('a click brings a chip to the front until something more urgent comes', () => {
  const there = { raid: true, fork: true };
  expect(share(there, { fork: true }, 'fork')).toEqual({ card: 'fork', chips: ['raid'] });
  expect(givesWay('fork', there, there)).toBe(false);
  expect(givesWay('fork', there, { ...there, ending: true })).toBe(false);
  expect(givesWay('fork', there, { ...there, demand: true })).toBe(true);
  expect(givesWay('fork', there, { raid: true })).toBe(true);
});

test('whoever opens something over an encounter keeps the way free', () => {
  const there = { tale: true, fork: true };
  expect(share(there, {}, null, true)).toEqual({ card: null, chips: ['tale', 'fork'] });
  expect(share(there, {}, 'fork', true)).toEqual({ card: 'fork', chips: ['tale'] });
  // Danger has a place of its own.
  expect(share({ ...there, raid: true }, {}, null, true).card).toBe('raid');
});

/** Nothing else is going on. */
const FREE: Hands = {
  low: false,
  placing: false,
  building: false,
  danger: false,
  forkFolded: false,
  forkWaits: false,
  speaking: false,
  reading: false,
  working: false,
  parade: false,
  lesson: false,
  moment: false,
  teaching: false,
};

test('what the picture tells comes before the cards, and what the city demands before the fork', () => {
  const there = { fork: true, ending: true, hint: true };
  const card = (hands: Partial<Hands>) => share(there, foldedOf({ ...FREE, ...hands }), null).card;
  expect(card({})).toBe('fork');
  // Read first that they listen, or they are up before anybody knows.
  expect(card({ lesson: true, forkWaits: true })).toBe('hint');
  // The whole city walks past: nothing lies on that, not even the words about it.
  expect(card({ parade: true, forkWaits: true })).toBeNull();
  expect(card({ working: true, forkWaits: true })).toBe('ending');
  // What came of an encounter does not open between two waves.
  expect(share({ ending: true, hint: true }, foldedOf({ ...FREE, moment: true }), null).card).toBeNull();
  expect(share({ fork: true, hint: true }, foldedOf({ ...FREE, working: true, forkWaits: true }), null)).toEqual({
    card: null,
    chips: ['fork'],
  });
});

test('while the light gets those from the shade no plank tells of the fork, until it presses', () => {
  const hud = (ticks: number, kinds: string[], choice: number | null = null) => {
    const here = kinds.map((kind) => ({ kind, count: 3 }));
    return {
      ...{ encounter: null, land: null, hounds: { count: 0 }, route: { fork: { ticks, choice } } },
      ...{ war: { coming: null, here, wyrm: null }, beast: { motion: 'walking', pace: 'steady', demand: null } },
    } as unknown as Hud;
  };
  const dry = [500, 251, 250].map((ticks) => tokenIsEnough(hud(ticks, ['dry']), false, false));
  expect(dry).toEqual([true, true, false]);
  // The last of them has just turned to dust.
  expect([true, false].map((dawn) => tokenIsEnough(hud(500, []), true, dawn))).toEqual([true, false]);
  // Against others the plank goes only from a small screen, and only once we have chosen.
  expect(tokenIsEnough(hud(500, ['reaver'], 1), true, false)).toBe(true);
  expect([
    tokenIsEnough(hud(500, ['reaver'], 1), false, false),
    tokenIsEnough(hud(500, ['reaver']), true, false),
  ]).toEqual([false, false]);
});

test('the fork waits as long as it can for whatever is worth looking at', () => {
  const hud = (ticks: number, changes: object = {}) =>
    ({
      ...PEACE,
      land: null,
      beast: { motion: 'walking', pace: 'steady' },
      route: { fork: { ticks } },
      ...changes,
    }) as unknown as Hud;
  expect(forkWaits(hud(500), false)).toBe(false);
  // Something we stand for.
  const busy = { encounter: { state: 'busy' } };
  expect([500, 251, 250].map((ticks) => forkWaits(hud(ticks, busy), false))).toEqual([true, true, false]);
  // As long as the beast stands the fork comes no closer.
  expect(forkWaits(hud(100, { ...busy, beast: { motion: 'resting', pace: 'steady' } }), false)).toBe(true);
  expect([forkWaits(hud(500), true), forkWaits(hud(100), true)]).toEqual([true, false]);
  // Whoever has just come into the Fallen City looks at it first.
  const city = { land: { gauge: 'stir', awake: false } };
  expect([500, 351, 350].map((ticks) => forkWaits(hud(ticks, city), false))).toEqual([true, true, false]);
});

// ---------------------------------------------------- those who listen

const listening = (here: Hud['war']['here'], beast: object = {}, war: object = {}, rest: object = {}) =>
  ({
    ...PEACE,
    war: { ...PEACE.war, here, arms: false, ...war },
    beast: { motion: 'walking', pace: 'steady', bracing: false, wish: null, ...beast },
    people: { on_ground: 0 },
    land: { gauge: 'stir', awake: true, ticks: null, causes: [] },
    frost: { lead: 2_000 },
    ...rest,
  }) as unknown as Hud;
const HUSHED = { kind: 'hushed', count: 3 } as const;
const RINGER = { kind: 'ringer', count: 1 } as const;

test('with the Frost behind us nobody begins to stand still, but whoever has almost done it goes on', () => {
  const near = (lead: number, beast: object = {}, ticks = 30) =>
    listening([HUSHED], beast, {}, { frost: { lead }, land: { gauge: 'stir', awake: true, ticks, causes: [] } });
  const walkOn = 'The Frost is close. Walk on (E)!';
  expect(adviceOf(near(260))).toBe('Stand still (Q) and hold on (X).');
  expect(adviceOf(near(240))).toBe(walkOn);
  const waits = { pace: 'rest', motion: 'resting', bracing: true };
  expect(adviceOf(near(240, waits))).not.toBe(walkOn);
  expect(callsOf(near(240, waits))).toEqual([]);
  expect(adviceOf(near(80, waits))).toBe(walkOn);
  expect(adviceOf(near(240, waits, 200))).toBe(walkOn);
});

test('against those who only listen one thing calls after the other, and the advice names all of it', () => {
  const both = [HUSHED, RINGER];
  expect([adviceOf(listening(both)), callsOf(listening(both))]).toEqual(['Horn (H) first, then Q and X.', ['horn']]);
  expect(adviceOf(listening(both, { pace: 'rest' }))).toBe('Horn (H) first, then X.');
  expect(adviceOf(listening([RINGER]))).toBe('Answer him with the horn (H).');
  expect(adviceOf(listening([HUSHED]))).toBe('Stand still (Q) and hold on (X).');
  expect(callsOf(listening([HUSHED]))).toEqual(['rest', 'brace']);
  expect(callsOf(listening([HUSHED], { pace: 'rest' }))).toEqual(['brace']);
  // Whoever has called to arms has decided otherwise.
  expect(callsOf(listening([HUSHED], {}, { arms: true }))).toEqual([]);
  expect(adviceOf(listening([HUSHED], { pace: 'rest' }, { arms: true }))).toBe('It ends when nobody is left to wake.');
  // But weapons rest, too, as long as everybody holds on: they lose us all the same.
  expect(adviceOf(listening([HUSHED], { pace: 'rest', bracing: true }, { arms: true }))).toBe('Nobody breathes.');
});

test('how long until they lose us is only told once that is certain', () => {
  const land = (causes: string[]) => ({
    land: { gauge: 'stir', awake: true, ticks: 250, causes: causes.map((cause) => ({ cause })) },
  });
  const still = { pace: 'rest' };
  expect(losesUsIn(listening([HUSHED], still, {}, land(['pace'])), true)).toBe(250);
  expect(losesUsIn(listening([HUSHED], still, {}, land(['pace'])), false), 'it still rolls to a halt').toBeNull();
  // One blow more or less, and it would be quite another time.
  expect(losesUsIn(listening([HUSHED], still, {}, land(['pace', 'fighting'])), true)).toBeNull();
  expect(losesUsIn(listening([HUSHED], still, { arms: true }, land(['pace'])), true)).toBeNull();
  expect(losesUsIn(listening([HUSHED], { ...still, bracing: true }, { arms: true }, land(['pace'])), true)).toBe(250);
});

test('right before the border nobody is told to stand still any more', () => {
  const land = { gauge: 'stir', awake: true, lull: 'border', ticks: null, causes: [] };
  const close = { land, route: { leg_left: 180, leg_length: 2_400 } };
  expect(adviceOf(listening([HUSHED], {}, {}, close))).toBe('Almost out.');
  expect(callsOf(listening([HUSHED], {}, {}, close))).toEqual([]);
  // Whoever was among us comes along for a while.
  const beyond = { land, route: { leg_left: 2_350, leg_length: 2_400 } };
  expect([adviceOf(listening([HUSHED], {}, {}, beyond)), callsOf(listening([HUSHED], {}, {}, beyond))]).toEqual([
    'We are out.',
    [],
  ]);
  expect(adviceOf(listening([HUSHED], {}, { arms: true }, beyond))).toBe('We are out.');
  // Whoever stands already stays with it.
  expect(adviceOf(listening([HUSHED], { pace: 'rest', bracing: true }, {}, close))).toBe('Nobody breathes.');
});

test('a horn that nobody would hear says why', () => {
  const bell = (state: string, hears_horn: boolean, rest: object = {}) =>
    deafTo(listening([], {}, {}, { land: { ringer: { state, ahead: 400, hears_horn } }, ...rest }));
  expect(bell('idle', false)).toBe('The watchman is still too far away to hear the horn.');
  expect(bell('over', true)).toBe('Nobody is on the ground.');
  // Awake or asleep: it relieves him.
  expect([bell('active', true), bell('idle', true)]).toEqual([null, null]);
  expect(bell('idle', false, { people: { on_ground: 2 } })).toBeNull();
});

test('whoever walks in his sleep only calls for soft steps, and only if ours would wake him', () => {
  const walker = (wakes: boolean) => ({ land: { gauge: 'stir', awake: false, walker: { ahead: 300, wakes } } });
  expect(callsOf(listening([], {}, {}, walker(true)))).toEqual(['slow']);
  expect(callsOf(listening([], { pace: 'slow' }, {}, walker(false)))).toEqual([]);
  // Whoever is here already is worse.
  expect(callsOf(listening([{ kind: 'crow', count: 2 }], {}, {}, walker(true)))).toEqual([]);
});

// ---------------------------------------------------------------- tempo

test('the speed comes back only when nothing dangerous and nothing undecided is left', () => {
  const { session, emit, tell } = fakeGame(3);
  const tempo = new Tempo(session, () => true);
  emit({ ev: 'encounter_opens', kind: 'well' });
  expect(session.speed.get()).toBe(1);
  tell({ encounter: { state: 'open' } });
  // Hounds come while the card is still open, and the Wyrm before they are gone.
  tell({ encounter: { state: 'over' }, hounds: { count: 4, coming: 90 } });
  tempo.reading = true;
  tell({ war: { coming: RAID, here: [], wyrm: null } });
  tempo.reading = false;
  expect(session.speed.get()).toBe(1);
  tell({ war: { coming: null, here: RAID.foes, wyrm: null } });
  expect(session.speed.get()).toBe(1);
  tell({});
  expect(session.speed.get()).toBe(3);
});

test('a storm slows the time down until everybody holds on, if it can do any harm', () => {
  const { session, emit, tell } = fakeGame(3);
  new Tempo(session, () => true);
  const weather = { kind: 'storm', begins: 0, gust: 60 };
  const storm = (sway: number, bracing: boolean) =>
    tell({ sky: { ...PEACE.sky, weather }, load: { sway }, beast: { ...PEACE.beast, bracing } });
  const begins = (kind: 'rain' | 'storm') => emit({ ev: 'weather_begins', kind });
  begins('rain');
  expect(session.speed.get()).toBe(3);
  begins('storm');
  storm(300, false);
  expect(session.speed.get()).toBe(1);
  storm(300, true);
  expect(session.speed.get()).toBe(3);
  begins('storm');
  storm(0, false);
  expect(session.speed.get()).toBe(3);
});

test('a pause does not make the game forget the speed, a choice of the player does', () => {
  const { session, emit, tell } = fakeGame(3);
  const tempo = new Tempo(session, () => true);
  emit({ ev: 'raid_coming', ...RAID });
  tell({ war: { coming: RAID, here: [], wyrm: null } });
  tempo.togglePause();
  tell({});
  expect(session.speed.get()).toBe(0);
  tempo.togglePause();
  expect(session.speed.get()).toBe(3);

  emit({ ev: 'raid_coming', ...RAID });
  tell({ war: { coming: RAID, here: [], wyrm: null } });
  tempo.choose(1);
  tell({});
  expect(session.speed.get()).toBe(1);
});

test('whoever wants to keep the speed keeps it', () => {
  const { session, emit } = fakeGame(3);
  new Tempo(session, () => false);
  emit({ ev: 'raid_coming', ...RAID });
  expect(session.speed.get()).toBe(3);
});

// --------------------------------------------------------------- digits

test('hammering on the digits never decides anything', () => {
  // The card came up at 10 000. The first digit could still be meant for the speed.
  const listening = new Listening(10_000);
  let last = 0;
  for (let now = 10_300; now < 16_000; now += 500) {
    expect(listening.hear(now, false)).toBe('swallowed');
    last = now;
  }
  expect(listening.from).toBe(last + 1_200);
  expect(listening.hear(last + 1_300, false)).toBe('answer');
  expect(new Listening(10_000).hear(11_300, false)).toBe('answer');
});

test('a digit on a locked answer costs no time', () => {
  const listening = new Listening(10_000);
  expect(listening.hear(11_400, true)).toBe('locked');
  expect(listening.hear(11_900, false)).toBe('answer');
});

// ------------------------------------------------------------- messages

function messagesOf(game = fakeGame()) {
  return { ...game, messages: new Messages(game.session) };
}
const texts = (messages: Messages) => messages.list.get().map(({ text }) => text);

test('events of the same kind that come together make one message, the newest stands first', () => {
  const { messages, emit } = messagesOf();
  emit({ ev: 'joined', names: ['Wren'] }, { ev: 'site_empty', site: 1 }, { ev: 'joined', names: ['Hob', 'Nell'] });
  // What is only nice to know is not said aloud. The log has it.
  expect(texts(messages)).toEqual(['Wren, Hob, and Nell climb up and stay.']);
  expect(messages.log.get().map(({ text }) => text)).toEqual([
    'Nothing left to gather there.',
    'Wren, Hob, and Nell climb up and stay.',
  ]);
});

test('different fates are not told in one sentence', () => {
  const { messages, emit } = messagesOf();
  emit(
    { ev: 'person_lost', name: 'Wren', loss: 'fell', to: null, x: 0 },
    { ev: 'person_lost', name: 'Hob', loss: 'starved', to: null, x: 0 },
  );
  expect(messages.list.get()).toHaveLength(2);
});

test('who is on the way to the altar is told before all other news', () => {
  const { messages, emit } = messagesOf();
  emit({ ev: 'offering_begins', resident: 1, name: 'Oswin', boon: 'calm' }, { ev: 'joined', names: ['Wren'] });
  expect(texts(messages)[0]).toContain('Wren');
  expect(newsOf(messages.list.get(), [], false).map(({ text }) => text)[0]).toContain('Oswin');
});

test('the wood calls nobody any more once we are out of it', () => {
  const { messages, emit, tell } = messagesOf();
  const edge = (there: boolean) => tell({ people: { swims: null }, land: { edge: there ? {} : null } });
  edge(true);
  emit({ ev: 'wood_calls', count: 2, hold: 9 });
  edge(true);
  expect(texts(messages)).toHaveLength(1);
  edge(false);
  expect(texts(messages)).toEqual([]);
});

test('whoever is out of the water again is no longer said to swim', () => {
  const { messages, emit, tell } = messagesOf();
  const swims = (ticks: number | null) => tell({ people: { swims: ticks } });
  emit({ ev: 'swims', resident: 1, name: 'Ottilie', ticks: 400 }, { ev: 'joined', names: ['Wren'] });
  swims(300);
  expect(texts(messages)).toHaveLength(2);
  swims(null);
  expect(texts(messages)).toEqual(['Wren climbs up and stays.']);
});

test('only the latest messages stay, and not forever', () => {
  const { messages, emit } = messagesOf();
  for (let id = 0; id < 9; id++) {
    emit({ ev: 'building_done', id, kind: 'tent', name: null });
    vi.advanceTimersByTime(6_000);
  }
  expect(messages.list.get().length).toBeLessThanOrEqual(5);
  vi.advanceTimersByTime(60_000);
  expect(messages.list.get()).toEqual([]);
});

test('messages wait while the game is paused', () => {
  const { messages, emit, session } = messagesOf();
  emit({ ev: 'building_done', id: 1, kind: 'tent', name: null });
  vi.advanceTimersByTime(4_000);
  session.setSpeed(0);
  vi.advanceTimersByTime(60_000);
  expect(messages.list.get()).toHaveLength(1);
  session.setSpeed(1);
  vi.advanceTimersByTime(2_000);
  expect(messages.list.get()).toHaveLength(1);
  vi.advanceTimersByTime(2_000);
  expect(messages.list.get()).toEqual([]);
});

test('what is only nice to know stands in the log, and an answer to a command does not', () => {
  const { messages, emit } = messagesOf();
  emit({ ev: 'wish_granted', wish: 'snack' });
  expect(texts(messages)).toEqual([]);
  messages.refuse({ why: 'beast_unwilling' });
  for (const loss of ['fell', 'starved', 'frozen', 'slain', 'shot'] as const)
    emit({ ev: 'person_lost', name: 'Wren', loss, to: null, x: 0 });
  expect(messages.list.get().length).toBeLessThan(5);
  const log = messages.log.get().map(({ text }) => text);
  expect(log).toHaveLength(6);
  expect(log.at(-1)).toContain('got what it wanted');
  // Whatever joins a message changes its line there as well.
  emit({ ev: 'joined', names: ['Hob'] }, { ev: 'joined', names: ['Nell'] });
  expect(messages.log.get()).toHaveLength(7);
  expect(messages.log.get()[0]!.text).toBe('Hob and Nell climb up and stay.');
});

test('somebody left standing is told once on a stretch', () => {
  const { messages, emit, tell } = messagesOf();
  const left = { ev: 'turned_away', count: 2, rag: false } as const;
  tell({ route: { leg: 4 } });
  emit(left);
  vi.advanceTimersByTime(60_000);
  emit(left);
  expect(texts(messages)).toEqual([]);
  tell({ route: { leg: 5 } });
  emit(left);
  expect(texts(messages)).toEqual(['2 people asked for a place. There was no bed. They watched us go.']);
});

test('hounds that turn back take their warning with them', () => {
  const { messages, emit } = messagesOf();
  emit({ ev: 'hounds_coming', count: 6, ticks: 90 });
  expect(texts(messages)).toEqual(['Howling behind us. 6 hounds.']);
  emit({ ev: 'hounds_gone', crushed: 0, barred: true });
  expect(texts(messages)).toEqual(['The hounds do not follow us in here.']);
});

test('what cannot be taken back is asked about first', () => {
  const { messages } = messagesOf();
  expect(messages.means('goad', 'This will kill Bramble.')).toBe(false);
  expect(texts(messages)).toEqual(['This will kill Bramble.']);
  expect(messages.means('bleed', 'So will this.'), 'something else').toBe(false);
  expect(messages.means('bleed', 'So will this.')).toBe(true);
  expect(messages.means('bleed', 'So will this.'), 'asked anew').toBe(false);
  vi.advanceTimersByTime(7_000);
  expect(messages.means('bleed', 'So will this.'), 'long forgotten').toBe(false);
});

test('whoever comes in the middle of a shaking only knows what its end says', () => {
  const told = (seen: Event[], buildings: number, people = 0, loaded = true) => {
    const game = fakeGame();
    if (loaded) game.tell({ beast: { motion: 'shaking' } });
    const { messages, emit } = messagesOf(game);
    emit(...seen, { ev: 'shake_ends', buildings, people });
    return messages.list.get().map(({ text, tone, brief }) => [text, tone, brief]);
  };
  const lost: Event = {
    ev: 'building_lost',
    id: 1,
    kind: 'tent',
    name: null,
    x: 0,
    level: 0,
    thrown: true,
    back: [0, 0, 0, 0],
  };
  expect(told([], 1)).toEqual([['Thrown off: 1 building.', 'urgent', '1 house gone']]);
  expect(told([lost], 2, 1)).toEqual([['Thrown off: 2 buildings and 1 person.', 'urgent', '1 of us, 2 houses gone']]);
  expect(told([], 0)).toEqual([['It has stopped shaking.', 'good', 'It has stopped shaking.']]);
  expect(told([{ ev: 'shake_begins' }], 0, 0, false)).toEqual([
    ['It has stopped shaking. Nothing fell.', 'good', 'Nothing fell.'],
  ]);
});

test('a refusal replaces the one before', () => {
  const { messages, tell } = messagesOf();
  messages.refuse({ why: 'no_lift' });
  messages.refuse({ why: 'no_beds' });
  expect(texts(messages)).toEqual(['There is no bed for them. Build one more Tent first (B).']);
  // Nobody is sent to build what fits nowhere.
  tell({ people: { count: 6, beds: 6, idle: 0, next_bed: 'deck' } });
  messages.refuse({ why: 'no_beds' });
  expect(texts(messages)).toEqual([
    'There is no bed for them. No ground is left for a Tent. A High Deck makes room (B).',
  ]);
});

test('a refusal goes with its reason', () => {
  const { messages, tell } = messagesOf();
  messages.refuse({ why: 'no_beds' });
  tell({ people: { count: 6, beds: 6, idle: 0 } });
  expect(texts(messages)).toHaveLength(1);
  tell({ people: { count: 6, beds: 8, idle: 0 } });
  expect(texts(messages)).toEqual([]);

  tell({ stores: { amounts: [3, 9, 0, 0] } });
  messages.refuse({ why: 'not_enough', missing: [5, 0, 0, 0] });
  tell({ stores: { amounts: [7, 0, 0, 0] } });
  expect(texts(messages)).toEqual(['Missing: 5 wood.']);
  tell({ stores: { amounts: [8, 0, 0, 0] } });
  expect(texts(messages)).toEqual([]);
  // Nobody can tell when this one ends. It goes after its time.
  messages.refuse({ why: 'feared' });
  tell({});
  expect(texts(messages)).toHaveLength(1);
});

test('that the altar is gone is said for itself, and what it means', () => {
  const { messages, emit, tell } = messagesOf();
  const lost = (id: number, kind: 'altar' | 'tent', thrown = true): Event => ({
    ev: 'building_lost',
    id,
    kind,
    name: null,
    x: 0,
    level: 0,
    thrown,
    back: [0, 0, 0, 0],
  });
  tell({ beast: { motion: 'walking', demand: null, stage: 3 } });
  emit({ ev: 'shake_begins' }, lost(1, 'altar'), lost(2, 'tent'), { ev: 'shake_ends', buildings: 2, people: 0 });
  expect(texts(messages)).toEqual([
    'Thrown off: Blood Altar and Tent.',
    'The altar is gone. It will choose for itself.',
  ]);
  // Burnt down it is told once, and before the beast wants lives nothing is said about them.
  const calm = messagesOf();
  calm.emit({ ev: 'burnt_down', id: 1, kind: 'altar', name: null, x: 0, level: 0 }, lost(1, 'altar'));
  expect(texts(calm.messages)).toEqual(['The altar is gone, and with it the three deeds.']);
  // Whoever takes it down knows it.
  calm.emit(lost(3, 'altar', false));
  expect(texts(calm.messages)[0]).toBe('Taken down: Blood Altar.');
});

test('two lines are enough: nothing that a sign says anyway, and in danger only the worst', () => {
  const { messages, emit } = messagesOf();
  const alert = (code: Alert['code'], level: number): Alert => ({
    code,
    level,
    subject: null,
    people: [],
    buildings: [],
    missing: [0, 0, 0, 0],
  });
  const worries = [alert('frost_near', 2), alert('fire', 3), alert('starving', 3), alert('no_beds', 1)];
  const news = (danger: boolean) => newsOf(messages.list.get(), worries, danger).map(({ text }) => text);
  emit(
    { ev: 'fire_breaks_out', id: 1, kind: 'tent', name: null, x: 0 },
    { ev: 'joined', names: ['Una'] },
    { ev: 'fire_out', id: 1, kind: 'tent', name: null },
    { ev: 'wounded', resident: 3, name: 'Wren', foe: null, health: 200, x: 0 },
  );
  expect(news(false)).toEqual(['Wren is wounded.', 'The fire is out: Tent.']);
  expect(news(true)).toEqual([]);
  emit({ ev: 'person_lost', name: 'Una', loss: 'slain', to: null, x: 0 });
  messages.refuse({ why: 'beast_unwilling' });
  expect(news(true)).toEqual(['The beast does not listen right now.', 'Una was cut down.']);
  // Whoever has ordered a shaking waits for what it has cost.
  emit({ ev: 'shake_begins' }, { ev: 'shake_ends', buildings: 0, people: 0 });
  expect(news(true)[0]).toBe('It has stopped shaking. Nothing fell.');
});

test('a storm is told by its gusts, one after the other, and in the end by what is left to mend', () => {
  const { messages, emit } = messagesOf();
  const damaged = (id: number) => ({ ev: 'building_damaged', id, kind: 'house', name: null, hp: 500 }) as const;
  const gust = (hurt: number, held = false, thrown = 0) => ({ ev: 'gust', hurt, thrown, held }) as const;
  // The troll throws in the same moment. That is another matter.
  emit(damaged(1), damaged(2), gust(2), damaged(3));
  expect(texts(messages)).toEqual(['Damaged: House.', 'A gust tears at 2 buildings.']);
  emit(damaged(1), gust(1, true));
  expect(texts(messages)).toEqual(['We held on, and the gust took little.', 'Damaged: House.']);
  emit(gust(0, false, 1));
  expect(texts(messages)[0]).toBe('A gust throws one of us down.');
  emit(gust(3, false, 2));
  expect(texts(messages)[0]).toBe('A gust tears at 3 buildings and throws two of us down.');
  const ends = { ev: 'weather_ends', kind: 'storm', hurt: 2, wood: 7 } as const;
  emit(gust(0), { ...ends, hurt: 0, wood: 0 });
  expect(texts(messages)).toEqual(['Damaged: House.']);
  emit(ends);
  expect(texts(messages)[0]).toBe('2 buildings are damaged. Mending takes 7 wood.');
});

test('in the morning we hear how the beast has slept, except in the last night', () => {
  const told = (sleepless: number, leg = 3) => {
    const { messages, emit, tell } = messagesOf();
    tell({ route: { leg, legs: 8 } });
    emit(
      { ev: 'day_turns', part: 'night', lamps: 9, sleepless },
      { ev: 'day_turns', part: 'morning', lamps: 9, sleepless },
    );
    return messages.list.get().map(({ text, tone }) => [text, tone]);
  };
  expect(told(0)).toEqual([['Bramble has slept well.', 'good']]);
  expect(told(1)).toEqual([['Bramble did not sleep. Every step is harder until it has.', 'bad']]);
  expect(told(2)[0]![0]).toContain('two nights');
  expect(told(2, 7)).toEqual([]);
});

test('a shaking is summed up once, and says that all held only if it did', () => {
  const { messages, emit } = messagesOf();
  const end = { ev: 'shake_ends', buildings: 0, people: 0 } as const;
  emit({ ev: 'shake_begins' }, end);
  expect(texts(messages)).toEqual(['It has stopped shaking. Nothing fell.']);
  emit({ ev: 'shake_begins' }, { ev: 'building_damaged', id: 1, kind: 'tent', name: null, hp: 500 }, end);
  expect(texts(messages)[0]).toBe('It has stopped shaking. 1 building is damaged.');
  const lost = (id: number): Event => ({
    ev: 'building_lost',
    id,
    kind: 'tent',
    name: null,
    x: 0,
    level: 0,
    thrown: true,
    back: [0, 0, 0, 0],
  });
  emit(
    { ev: 'shake_begins' },
    lost(2),
    lost(3),
    { ev: 'building_damaged', id: 1, kind: 'tent', name: null, hp: 100 },
    { ...end, buildings: 2, people: 1 },
  );
  expect(texts(messages)[0]).toBe('Thrown off: 2×\u00a0Tent and 1 person. 1 building is damaged.');
  expect(messages.list.get()).toHaveLength(3);
});

test('what an old decision brings is only bad news if it is bad', () => {
  const { messages, emit } = messagesOf();
  emit(
    { ev: 'aftermath', what: 'calf_parts', names: [], frost: 410 },
    { ev: 'aftermath', what: 'calf_dies', names: [], frost: 0 },
  );
  expect(messages.list.get().map(({ tone }) => tone)).toEqual(['urgent', 'good']);
});

test('no message repeats a warning that can be seen', () => {
  const { messages, emit } = messagesOf();
  emit(
    { ev: 'fire_breaks_out', id: 7, kind: 'house', name: null, x: 0 },
    { ev: 'wounded', resident: 3, name: 'Wren', foe: null, health: 200, x: 0 },
  );
  const [wounded, fire] = messages.list.get();
  const alert = (code: Alert['code'], people: number[] = []): Alert => ({
    code,
    level: 3,
    subject: null,
    people,
    buildings: [],
    missing: [0, 0, 0, 0],
  });
  expect(isWarnedOf(fire!, [alert('fire')])).toBe(true);
  expect(isWarnedOf(fire!, [alert('frost_near')])).toBe(false);
  expect(isWarnedOf(wounded!, [alert('wounded', [3, 5])])).toBe(true);
  expect(isWarnedOf(wounded!, [alert('wounded', [5])])).toBe(false);
});

test('after a fight nobody is called to arms again', () => {
  const at = (war: object, hounds: object = PEACE.hounds) =>
    isFight({ war: { ...PEACE.war, arms: false, ...war }, hounds } as unknown as Hud);
  expect(at({})).toBe(false);
  expect([at({ coming: RAID }), at({ here: RAID.foes }), at({ arms: true })]).toEqual([true, true, true]);
  expect(at({}, { count: 3, coming: 90 })).toBe(true);
});

// ---------------------------------------------------------- the one voice

test('one thing speaks at a time: once, unless it is bad enough or runs out of time', () => {
  const told = (key: string, level: number, stays = false): Told => ({
    key,
    level,
    stays,
    icon: 'warning',
    text: key,
    brief: key,
    remedy: null,
  });
  const [fire, deep, hungry, idle] = [told('fire', 3), told('deep', 2, true), told('hungry', 2), told('idle', 1)];
  const speaks = (all: Told[], said = {}, quiet = false) => speakerOf(all, said, quiet)?.key ?? null;
  // Whatever can wait is a sign and nothing more.
  expect(speaks([idle])).toBeNull();
  expect(speaks([hungry, idle])).toBe('hungry');
  expect(speaks([hungry, idle], { hungry: 2 })).toBeNull();
  // It has got worse since then.
  expect(speaks([told('hungry', 3)], { hungry: 2 })).toBe('hungry');
  expect(speaks([deep, hungry], { deep: 2 })).toBe('deep');
  expect(speaks([fire, deep], { fire: 3 })).toBe('fire');
  // While something else is being read only what cannot wait breaks in, and the Frost.
  expect(speaks([deep, hungry], {}, true)).toBeNull();
  expect(speaks([deep, fire], {}, true)).toBe('fire');
  expect(speaks([deep, told('frost_near', 2, true)], {}, true)).toBe('frost_near');
});

test('the keys that are named in a sentence are the ones that hop', () => {
  expect(keysIn('Stand still (Q). Hold on (X), and they lose us.')).toBe('QX');
  expect(keysIn('The guide knows everything else (F1).')).toBe('F1');
  expect(keysIn('Builders tie it together, even without wood.')).toBe('');
});

// ------------------------------------------------------------ big words

function skyOf(game = fakeGame()) {
  const hushed = new Observable(false);
  const sky = new Sky(game.session, hushed);
  sky.room = ROOM.free;
  const title = () => sky.words.get()?.title ?? sky.words.get()?.line;
  return { ...game, sky, hushed, title };
}

test('big words queue, so that a new stage of red gets its full moment', async () => {
  const { sky, emit, title } = skyOf();
  sky.say({ title: 'The High Fells' }, ROOM.free, false);
  emit({ ev: 'red_rises', stage: 2 }, { ev: 'devoured', name: 'Una', x: 0 });
  await Promise.resolve();
  const seen = [];
  for (let second = 0; second < 17; second++) {
    seen.push(title());
    vi.advanceTimersByTime(1_000);
  }
  expect([...new Set(seen)]).toEqual(['The High Fells', 'Crimson', 'Una']);
  expect(seen.filter((name) => name === 'Crimson').length).toBeGreaterThanOrEqual(5);
  expect(title()).toBeUndefined();
});

test('death waits for room, a new stage of red for peace, and a landscape is soon no news any more', async () => {
  const { sky, emit, title } = skyOf();
  sky.room = ROOM.none;
  sky.say({ title: 'The High Fells' }, ROOM.free, false);
  emit({ ev: 'red_rises', stage: 1 }, { ev: 'devoured', name: 'Una', x: 0 });
  await Promise.resolve();
  vi.advanceTimersByTime(20_000);
  expect(title()).toBeUndefined();
  sky.room = ROOM.fight;
  expect(title()).toBe('Una');
  vi.advanceTimersByTime(6_000);
  expect(title()).toBeUndefined();
  sky.room = ROOM.free;
  expect(title()).toBe('Stained');
  vi.advanceTimersByTime(6_000);
  expect(title()).toBeUndefined();
});

test('what the lone light was is told even after a card has been open for long', () => {
  const { sky, emit, title } = skyOf();
  sky.room = ROOM.none;
  emit({ ev: 'light_seen', kind: null }, { ev: 'light_reached', kind: 'nothing' });
  vi.advanceTimersByTime(20_000);
  sky.room = ROOM.peace;
  expect(title()).toBe(t.events.light_reached([{ ev: 'light_reached', kind: 'nothing' }], 'Bramble'));
});

test('while the beast takes somebody, and for a moment after that, nobody says a word', async () => {
  const { sky, emit, hushed, title } = skyOf();
  emit({ ev: 'devoured', name: 'Una', x: 0 });
  hushed.set(true);
  await Promise.resolve();
  expect([title(), sky.silence.get()]).toEqual([undefined, true]);
  vi.advanceTimersByTime(3_000);
  hushed.set(false);
  vi.advanceTimersByTime(1_900);
  expect([title(), sky.silence.get()]).toEqual([undefined, true]);
  vi.advanceTimersByTime(200);
  expect([title(), sky.silence.get()]).toEqual(['Una', false]);
});

test('the end of a raid names our dead, the end of the Wyrm speaks for itself', () => {
  const { sky, emit, title } = skyOf();
  const ends = { ev: 'raid_ends', slain: 4, stolen: 0 } as const;
  emit(
    { ev: 'raid_begins', foes: RAID.foes, ahead: false },
    { ev: 'person_lost', name: 'Una', loss: 'slain', to: null, x: 0 },
    { ev: 'person_lost', name: 'Hob', loss: 'gave_up', to: null, x: 0 },
    { ev: 'person_lost', name: 'Nell', loss: 'shot', to: null, x: 0 },
    { ...ends, killed: 2 },
  );
  // A quiet line for the first death, and then the sum with all the names.
  expect(title()).toBe('Una was cut down.');
  vi.advanceTimersByTime(5_000);
  expect(title()).toBe('They are gone');
  expect(sky.words.get()!.line).toBe('Una and Nell are dead. They lost 4.');
  vi.advanceTimersByTime(6_000);

  emit(
    { ev: 'raid_begins', foes: [{ kind: 'wyrm', count: 1 }], ahead: true },
    { ev: 'foes_slain', kind: 'wyrm', count: 1, x: 0 },
    { ...ends, slain: 1, killed: 0 },
  );
  expect(title()).toBe('The Carrion Wyrm is dead');
  vi.advanceTimersByTime(6_000);
  expect(title()).toBeUndefined();
});

test('a Wyrm that has had enough is not dead, and says so once', () => {
  const { emit, title } = skyOf();
  emit(
    { ev: 'raid_begins', foes: [{ kind: 'wyrm', count: 1 }], ahead: true },
    { ev: 'wyrm_leaves' },
    { ev: 'raid_ends', slain: 0, stolen: 0, killed: 0 },
  );
  expect(title()).toBe('The Wyrm is gone');
  vi.advanceTimersByTime(7_000);
  expect(title()).toBeUndefined();
});

test('nobody is said to be there who has stayed in the wood meanwhile', () => {
  const { sky, emit } = skyOf();
  emit({ ev: 'raid_begins', foes: [{ kind: 'host', count: 5 }], ahead: true });
  emit({ ev: 'person_lost', name: 'Nell', loss: 'stayed', to: null, x: 0 });
  emit({ ev: 'raid_ends', slain: 2, killed: 0, stolen: 0 });
  vi.advanceTimersByTime(100);
  expect(sky.words.get()).toMatchObject({ title: 'They are gone', line: '2 of them are dead.' });
});

test('nobody is said to be there who still sits in a basket or swims', () => {
  const line = (changes: object) => {
    const { sky, emit, tell } = skyOf();
    emit({ ev: 'raid_begins', foes: [{ kind: 'heron', count: 3 }], ahead: true });
    tell(changes);
    emit({ ev: 'raid_ends', slain: 1, killed: 0, stolen: 0 });
    vi.advanceTimersByTime(100);
    return sky.words.get()?.line;
  };
  expect(line({})).toContain('We are all still here.');
  expect(line({ people: { ...PEACE.people, taken: [{ id: 1, name: 'Maud' }] } })).toBe('1 of them is dead.');
  expect(line({ alerts: [{ code: 'swims', level: 2 }] })).toBe('1 of them is dead.');
});

test('whoever is still hit when the last of them runs is not said to be there', () => {
  const { sky, emit } = skyOf();
  emit({ ev: 'raid_begins', foes: RAID.foes, ahead: false });
  emit({ ev: 'raid_ends', slain: 10, stolen: 0, killed: 0 });
  vi.advanceTimersByTime(100);
  expect(sky.words.get()?.line).toContain('We are all still here.');
  emit({ ev: 'person_lost', name: 'Tansy', loss: 'shot', to: null, x: 0 });
  vi.advanceTimersByTime(100);
  expect(sky.words.get()).toMatchObject({ title: 'They are gone', line: 'Tansy is dead. They lost 10.' });
});

test('nobody is said to be there who has died beside the fight', () => {
  const end = { ev: 'raid_ends', slain: 0, stolen: 0, killed: 0 } as const;
  const line = (...before: Event[]) => {
    const { sky, emit, session, tell } = skyOf();
    tell({ route: { leg: 5 } });
    Object.assign(session, { book: () => [] });
    emit({ ev: 'raid_begins', foes: RAID.foes, ahead: false }, ...before, { ev: 'hushed_lose_us' }, end);
    for (let i = 0; i < 9 && sky.words.get()?.title !== 'They sleep again'; i++) vi.advanceTimersByTime(1_000);
    return sky.words.get();
  };
  expect(line()).toMatchObject({ title: 'They sleep again', line: 'We are all still here.' });
  const eaten = line({ ev: 'person_lost', name: 'Tansy', loss: 'devoured', to: null, x: 0 });
  expect([eaten?.title, eaten?.line]).toEqual(['They sleep again', undefined]);
});

test('nobody says that it is over once the next of them are up', () => {
  const { emit, title } = skyOf();
  const ends = { ev: 'raid_ends', slain: 0, stolen: 0 } as const;
  const begins = { ev: 'raid_begins', foes: RAID.foes, ahead: false } as const;
  emit(begins, { ...ends, killed: 0 });
  expect(title()).toBe('They are gone');
  emit({ ev: 'hushed_wake', count: 4 });
  expect(title()).toBe('Doors open along the street.');
  vi.advanceTimersByTime(20_000);
  // Our dead are named all the same.
  emit({ ev: 'person_lost', name: 'Una', loss: 'slain', to: null, x: 0 }, { ...ends, killed: 1 }, begins);
  vi.advanceTimersByTime(5_000);
  expect(title()).toBe('They are gone');
});

test('the calf dies as one of us, and the end of the raid does not pass over it', () => {
  const { sky, emit, title } = skyOf();
  sky.room = ROOM.none;
  emit(
    { ev: 'person_lost', name: 'Una', loss: 'slain', to: null, x: 0 },
    { ev: 'aftermath', what: 'calf_dies', names: [], frost: 0 },
    { ev: 'raid_ends', slain: 0, stolen: 0, killed: 1 },
  );
  sky.room = ROOM.free;
  expect(title()).toBe('They are gone');
  vi.advanceTimersByTime(6_000);
  expect(title()).toBe('The calf is dead. Bramble tried twice to lift it.');
});

test('at nightfall our lamps are counted, after a fight if there is one, and in the morning whoever is missing', () => {
  const night = (...events: Event[]) => {
    const game = skyOf();
    game.tell({ sky: { part: 'night' }, people: { count: 14 } });
    game.emit({ ev: 'day_turns', part: 'night', lamps: 14, sleepless: 0 }, ...events);
    vi.advanceTimersByTime(20_000);
    return game;
  };
  const dies = (name: string): Event => ({ ev: 'person_lost', name, loss: 'slain', to: null, x: 0 });
  const dawn = (...events: Event[]) => {
    const { emit, title } = night(...events);
    emit({ ev: 'day_turns', part: 'morning', lamps: 14, sleepless: 0 });
    return title();
  };
  expect(dawn()).toBe('It is getting light. Nobody is missing.');
  expect(dawn(dies('Una'), dies('Hob'))).toBe('It is getting light. Una and Hob do not see it.');
  // Whoever has left us is not here, but may well see it.
  expect(dawn({ ev: 'person_lost', name: 'Nell', loss: 'gave_up', to: null, x: 0 })).toBe('It is getting light.');

  const { sky, emit, tell, title } = skyOf();
  tell({ sky: { part: 'night' }, people: { count: 14 } });
  sky.room = ROOM.fight;
  emit({ ev: 'day_turns', part: 'night', lamps: 14, sleepless: 0 }, dies('Una'));
  expect(sky.words.get()).toMatchObject({ line: 'Una was cut down.', more: 'A lamp goes out.' });
  tell({ sky: { part: 'night' }, people: { count: 13 } });
  vi.advanceTimersByTime(20_000);
  expect(title()).toBeUndefined();
  sky.room = ROOM.free;
  expect(title()).toBe('Night. Thirteen lamps.');
  sky.room = ROOM.fight;
  vi.advanceTimersByTime(20_000);
  sky.room = ROOM.free;
  expect(title(), 'only once').toBeUndefined();
});

test('a story stays for as long as it takes to read it', () => {
  const { emit, title } = skyOf();
  const tale = { of: 'dead', name: 'Lowell', loss: 'frozen' } as const;
  emit({ ev: 'evening_circle', tale });
  vi.advanceTimersByTime(4_600);
  expect(title()).toContain('Lowell');
  vi.advanceTimersByTime(4_000);
  expect(title()).toBeUndefined();
});

test('a burial is one short line, and who stood by comes after it where there is room', () => {
  const { sky, emit } = skyOf();
  emit({ ev: 'buried', resident: 1, name: 'Una', mourners: ['Hob', 'Nell'], x: 0 });
  expect(sky.words.get()).toMatchObject({
    line: 'Una lies by the road, under stones, with a light.',
    more: 'Hob and Nell stood by.',
  });
});

test('the line of a fight keeps its place from the announcement to the end', () => {
  const hud = (war: object, hounds: object = {}) =>
    ({ war: { ...PEACE.war, ...war }, hounds: { ...PEACE.hounds, ...hounds } }) as unknown as Hud;
  const announced = roomForFight(hud({ coming: RAID }));
  expect(announced).toBeGreaterThan(0);
  expect(roomForFight(hud({ here: RAID.foes }))).toBe(announced);
  expect(roomForFight(hud({}, { count: 4, coming: 90 }))).toBe(announced);
  expect(roomForFight(hud({ here: [{ kind: 'wyrm', count: 1 }] }))).toBeGreaterThan(announced);
  expect(roomForFight(hud({}))).toBe(0);
});

test('fire on the road is offered in one place only', () => {
  const hud = (war: object, burn: object = {}, hounds: object = {}) =>
    ({
      war: { ...PEACE.war, ...war },
      hounds: { ...PEACE.hounds, ...hounds },
      deeds: { burn: { blocked: null, fuel: null, chair: false, holds: 2, ...burn } },
    }) as unknown as Hud;
  expect(fireAt(hud({ coming: RAID }), true)).toBe('card');
  // The card of the raid waits as a chip, or they come from ahead: then the warning has the button.
  expect(fireAt(hud({ coming: RAID }), false)).toBeNull();
  expect(fireAt(hud({ coming: { ...RAID, ahead: true } }), true)).toBeNull();
  expect(fireAt(hud({ here: RAID.foes }), false)).toBe('line');
  // Hounds are in sight for a while before they can bite. Until then only their card speaks of them.
  const pack = { here: [{ kind: 'hound', count: 5 }] };
  expect(fireAt(hud(pack, {}, { count: 5, coming: 60 }), true)).toBe('card');
  expect(fightersOf(hud(pack, {}, { count: 5, coming: 60 }))).toEqual([]);
  expect(fireAt(hud(pack, {}, { count: 5 }), false)).toBe('line');
  // So it is with a raid whose first are in sight, until one of them is at the beast.
  const near = { coming: RAID, here: RAID.foes };
  expect(fightersOf(hud(near))).toEqual([]);
  expect(fightersOf(hud({ ...near, on_ground: 1 }))).toEqual(RAID.foes);
  // It is not ready, or no wood is left, but a house.
  expect(fireAt(hud({ here: RAID.foes }, { blocked: { why: 'not_yet', ticks: 9 } }), false)).toBeNull();
  const blocked = { why: 'not_enough', missing: [20, 0, 0, 0] };
  const fuel = { id: 3, kind: 'tent' };
  expect(fireAt(hud({ coming: RAID }, { blocked, fuel }), true)).toBe('card');
  // The line has no room for its name, the warning has.
  expect(fireAt(hud({ here: RAID.foes }, { blocked, fuel }), false)).toBeNull();
});

test('whoever loads a journey in the middle of a fight hears the names the book still knows', () => {
  const book = [
    { name: 'Una', fate: 'slain', leg: 2 },
    { name: 'Hob', fate: 'gave_up', leg: 2 },
    { name: 'Nell', fate: 'shot', leg: 1 },
    { name: 'Odo', fate: null, leg: 2 },
    { name: 'Walt', fate: 'shot', leg: 2 },
  ];
  const told = (killed: number): string | undefined => {
    const game = fakeGame();
    game.tell({ route: { leg: 2 } });
    Object.assign(game.session, { book: () => book });
    const { sky, emit } = skyOf(game);
    emit({ ev: 'raid_ends', slain: 0, stolen: 0, killed });
    return sky.words.get()!.line;
  };
  expect(told(2)).toBe('Una and Walt are dead.');
  // One of the two has died before. Nobody knows which.
  expect(told(1)).toBe('We lost 1 person.');
});
