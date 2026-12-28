import { expect, test, vi } from 'vitest';
import { iconSheets, sheetOf } from '../../web/src/assets/manifest';
import {
  type Event,
  FOE_KIND,
  type Alert,
  type AlertCode,
  type BeastHud,
  type BuildingKind,
  type BurnHud,
  type NextBed,
  type Hud,
  type Lull,
  type Outcome,
} from '../../web/src/generated/types';
import { t, type AlertFacts } from '../../web/src/i18n';
import { endsMoment, forgetNews, isNews, same } from '../../web/src/ui/hooks';
import { linesOf } from '../../web/src/ui/parts/Book';
import { burnWith, fuelOf } from '../../web/src/ui/play/BurnRoad';
import { dueHint } from '../../web/src/ui/play/Hints';
import { reasonsOf, temperOf } from '../../web/src/ui/play/mood';
import { toneOfLoad, whyNobodyGoes } from '../../web/src/ui/play/tables';
import { lookOf } from '../../web/src/ui/screens/Offering';

test('sentences fit one and several people', () => {
  const lost = (names: string[]) =>
    names.map((name) => ({ ev: 'person_lost', name, loss: 'shaken', to: null, x: 0 }) as const);
  expect(t.events.person_lost(lost(['Wren']), 'Bramble')).toBe('Wren was thrown off, and nobody saw where.');
  expect(t.events.person_lost(lost(['Wren', 'Hob']), 'Bramble')).toBe(
    'Wren and Hob were thrown off, and nobody saw where.',
  );
  const done = (['tent', 'house', 'tent'] as const).map(
    (kind, id) => ({ ev: 'building_done', id, kind, name: null }) as const,
  );
  expect(t.events.building_done(done, 'Bramble')).toBe('Finished: 2×\u00a0Tent and House.');
  const flees = (...counts: number[]) => counts.map((count) => ({ ev: 'foes_flee', count, dread: false }) as const);
  const hounds = (...shots: boolean[]) => shots.map((shot) => ({ ev: 'hound_crushed', x: 0, shot }) as const);
  expect(t.events.hound_crushed(hounds(false, false), 'Bramble')).toBe('2 hounds under the hooves.');
  expect(t.events.hound_crushed(hounds(true, false, true), 'Bramble')).toBe(
    '1 hound under the hooves, 2 shot from above.',
  );
  // An arrow is no hoof: whoever has only a Nest does not learn that the hooves strike by themselves.
  expect(t.events.hound_crushed(hounds(true), 'Bramble')).toBe('1 hound shot from above.');
  expect(t.events.foes_flee(flees(1), 'Bramble')).toBe('They have had enough. One of them runs.');
  expect(t.events.foes_flee(flees(1, 2), 'Bramble')).toBe('They have had enough. 3 of them run.');
  expect(t.events.foes_flee([{ ev: 'foes_flee', count: 4, dread: true }], 'Bramble')).toContain(
    'what we have made of it',
  );
});

test('nobody is promised to a post that no free hand would do for', () => {
  const why = (filled: number, free: number, idle: number) =>
    whyNobodyGoes({ job: 'keeper', filled, slots: 2, free }, idle);
  expect(why(0, 3, 3)).toBeNull();
  expect(why(2, 3, 3)).toBe(t.people.allThere);
  expect(why(0, 0, 0)).toBe(t.people.nobodyFree);
  expect(why(0, 0, 9)).toMatch(/in bloom/);
});

test('a card says once that it is there, and again to whoever wants to be told again', () => {
  expect([isNews('gather'), isNews('rest'), isNews('gather')]).toEqual([true, true, false]);
  forgetNews();
  expect(isNews('gather')).toBe(true);
});

test('a long list of damage becomes a number with the one that hurts the most', () => {
  const kinds = ['tent', 'deck', 'tent', 'drum', 'house'] as const;
  const damaged = kinds.map((kind, id) => ({ ev: 'building_damaged', id, kind, name: null, hp: 300 }) as const);
  expect(t.events.building_damaged(damaged, 'Bramble')).toBe('Damaged: 5 buildings, Drum Tower among them.');
  expect(t.events.building_damaged(damaged.slice(0, 3), 'Bramble')).toBe('Damaged: 2×\u00a0Tent and High Deck.');
});

test('what was improved is called by its name, and is the first to be named when it suffers', () => {
  const hit = (id: number, kind: BuildingKind, name: string | null) =>
    ({ ev: 'building_damaged', id, kind, name, hp: 300 }) as const;
  const improved = { ev: 'building_improved', id: 1, kind: 'house', name: 'Lowell' } as const;
  expect(t.events.building_improved([improved], 'Bramble')).toBe('Lowell’s Longhouse stands.');
  const some = [hit(2, 'tent', null), hit(1, 'house', 'Lowell')];
  expect(t.events.building_damaged(some, 'Bramble')).toBe('Damaged: Tent and Lowell’s Longhouse.');
  const many = [hit(3, 'drum', null), hit(4, 'nest', null), ...some];
  expect(t.events.building_damaged(many, 'Bramble')).toBe('Damaged: 4 buildings, Lowell’s Longhouse among them.');
  const fuel = { id: 1, kind: 'house' } as const;
  expect(t.burn.with({ ...fuel, name: null })).toBe('Burn the road: the House');
  expect(t.burn.instead({ ...fuel, name: 'Lowell' })).toContain(
    'Lowell’s Longhouse goes into the fire: nothing we can spare stands nearer to the tail.',
  );
  // A very good chair burns before any house, and says so, too.
  expect(fuelOf({ fuel, chair: true } as unknown as BurnHud)).toBe('chair');
  expect(t.burn.with('chair')).toBe('Burn the road: the good chair');
  expect(t.burn.again('chair')).toContain('L again, and the good chair goes into the fire.');
  expect(burnWith('chair')).toEqual({ do: 'burn_road', building: null });
});

test('whoever loses a house with a name loses the sign as well', () => {
  const lost = (kind: BuildingKind, name: string | null): Extract<Event, { ev: 'building_lost' }> => ({
    ev: 'building_lost',
    id: 1,
    kind,
    name,
    x: 0,
    level: 0,
    thrown: true,
    back: [0, 0, 0, 0],
  });
  expect(t.events.building_lost([lost('house', 'Lowell')], 'Bramble')).toBe('Lost: Lowell’s Longhouse, sign and all.');
  expect(t.events.building_lost([lost('house', null)], 'Bramble')).toBe('Lost: House.');
  const two = [lost('house', 'Lowell'), lost('tent', null)];
  expect(t.events.building_lost(two, 'Bramble')).toBe('Lost: Lowell’s Longhouse and Tent.');
});

test('a warning calls a building by its name, and says what becomes of a lift', () => {
  const windlass = { kind: 'lift', name: 'Primrose' } as const;
  const one = { ...FACTS, count: 1 };
  expect(t.alerts.idle({ ...one, building: windlass })).toBe('Nobody works here: Primrose’s Windlass');
  expect(t.alerts.no_builders({ ...one, building: { kind: 'lift', name: null } })).toBe(
    'Nobody has time to build: Rope Lift',
  );
  expect(t.alerts.no_lift({ ...one, lift: 'improving' })).toBe('The Windlass is not finished');
});

test('the end tells of the houses that bear a name, and first of those whose namesake is not there', () => {
  const longhouse = { kind: 'house', name: 'Lowell' } as const;
  const cabin = { kind: 'tent', name: 'Una' } as const;
  const book = [
    { name: 'Lowell', fate: 'slain', leg: 3 },
    { name: 'Una', fate: null, leg: 0 },
  ];
  const told = (houses: Parameters<typeof t.end.story>[3], cause: 'frost' | null = null) => {
    const kind = cause ? 'beast_died' : 'arrived';
    const record = { book, tales: [], wyrms: 0, offered: 0, devoured: 0 };
    return t.end.story({ kind, cause, leaves: 1, record } as unknown as Outcome, 'Bramble', 8, houses).at(-1);
  };
  expect(told([cabin, longhouse])).toBe('Lowell’s Longhouse came all the way. Lowell did not.');
  expect(told([cabin])).toBe('Una’s Cabin came all the way with us.');
  expect(told([longhouse], 'frost')).toBe('Lowell’s Longhouse stands empty.');
  expect(told([])).not.toContain('all the way');
});

test('what we take down ourselves tells what came back', () => {
  const taken = (id: number, back: [number, number, number, number]) =>
    ({ ev: 'building_lost', id, kind: 'tent', name: null, x: 0, level: 0, thrown: false, back }) as const;
  expect(t.events.building_lost([taken(1, [5, 0, 0, 0]), taken(2, [5, 1, 0, 0])], 'Bramble')).toBe(
    'Taken down: 2×\u00a0Tent. 10 wood and 1 stone back.',
  );
  expect(t.events.building_lost([taken(1, [0, 0, 0, 0])], 'Bramble')).toBe('Taken down: Tent.');
});

test('after a raid the living and the dead are counted, ours by name', () => {
  expect(t.sky.toll({ slain: 1, stolen: 0 }, [], true)).toBe('1 of them is dead. We are all still here.');
  expect(t.sky.toll({ slain: 1, stolen: 3 }, [], false)).toBe('1 of them is dead. They got away with 3 goods.');
  expect(t.sky.toll({ slain: 0, stolen: 0 }, 0, false)).toBe('');
  expect(t.sky.toll({ slain: 5, stolen: 12 }, ['Una', 'Walt'], false)).toBe(
    'Una and Walt are dead. They lost 5. They got away with 12 goods.',
  );
  expect(t.sky.toll({ slain: 0, stolen: 0 }, 2, false)).toBe('We lost 2 people.');
});

test('every tale and every ending fits on its card and names everybody', () => {
  const facts = { beast: 'Bramble', joined: ['Wren', 'Hob'], lost: ['Nell'], whom: ['Lowell', 'Una'] };
  const whom = { dead: 'Lowell', leg: 4, friend: 'Una', living: null };
  const texts = [
    ...[null, 'Una'].flatMap((living) =>
      Object.values(t.tales).map((tale) => tale.text(facts.beast, { ...whom, living })),
    ),
    ...Object.values(t.endings).map((ending) => ending(facts)),
  ];
  for (const text of texts) {
    expect(text).toMatch(/^[A-Z“].*[.?!]$/);
    expect(text).not.toMatch(/undefined| {2}/);
    expect(text.length, text).toBeLessThanOrEqual(300);
  }
  expect(t.endings.well_rope_torn(facts)).toContain('Nell');
});

test('numbers, times and goods', () => {
  const { number, percent, signed, clock, span, duration, goods } = t.format;
  expect(number(12345)).toBe('12,345');
  expect(percent(-355)).toBe('\u221236%');
  expect([signed(3), signed(0), signed(-3)]).toEqual(['+3', '0', '\u22123']);
  expect(clock(1859)).toBe('3:05');
  expect([span(1), span(250), span(1859)]).toEqual(['0:01', '0:25', '3:06']);
  expect([duration(251), duration(1859)]).toEqual(['26\u00a0s', '3\u00a0min']);
  expect(goods([10, 0, 0, 4], t.goods)).toBe('10 wood and 4 herbs');
  expect(goods([1, 0, 0, 1], t.goods)).toBe('1 wood and 1 herb');
});

const ANGRY: Alert[] = [
  { code: 'beast_angry', level: 2, subject: null, people: [], buildings: [], missing: [0, 0, 0, 0] },
];

/** What the card of the beast knows about everything else. */
const hudOf = (changes: Partial<BeastHud>, alerts: Alert[] = [], deeds = {}, war = {}) =>
  ({
    beast: beast(changes),
    alerts,
    deeds: { goaded: 0, offering: null, ...deeds },
    war: { chains: 0, wyrm: null, fires: 0, aboard: 0, climbing: 0, on_ground: 0, ...war },
  }) as unknown as Hud;

/** A beast without a worry, and what is different about it. */
const beast = (changes: Partial<BeastHud>) =>
  ({
    motion: 'walking',
    mood: 500,
    anger: 0,
    causes: [],
    misses: null,
    grudge: null,
    offence: null,
    ...changes,
  }) as BeastHud;

test('word, bar, face and reasons for the mood say the same', () => {
  const words = [100, 300, 500, 700, 900].map((mood) => temperOf(hudOf({ mood })).word);
  expect(words).toEqual(['Miserable', 'Grumpy', 'Calm', 'Content', 'Happy']);
  expect(temperOf(hudOf({ mood: 450 }))).toMatchObject({ value: 450, measure: 'Mood', tone: 'good', face: 'calm' });
  // One word for anger, whatever the mood. The lowest mood alone is misery.
  for (const mood of [100, 650])
    expect(temperOf(hudOf({ mood, anger: 700 }, ANGRY))).toEqual({
      word: 'Angry',
      value: 700,
      measure: 'Anger',
      tone: 'poor',
      face: 'angry',
    });
  expect(temperOf(hudOf({ mood: 100 })).face).not.toBe('angry');
});

test('nobody smiles or sleeps while somebody dies, the town burns or the beast is driven on', () => {
  const face = (...of: Parameters<typeof hudOf>) => temperOf(hudOf(...of)).face;
  expect([face({ mood: 900 }), face({ mood: 900, motion: 'resting' })]).toEqual(['happy', 'sleep']);
  expect(temperOf(hudOf({ mood: 900 }, [], { goaded: 80 }))).toMatchObject({ face: 'angry', word: 'Goaded' });
  expect(temperOf(hudOf({ mood: 900 }, [], {}, { chains: 2 }))).toMatchObject({ face: 'angry', word: 'Fighting' });
  for (const motion of ['walking', 'resting'] as const) {
    expect(face({ mood: 900, motion }, [], { offering: { name: 'Una' } })).toBe('tired');
    expect(face({ mood: 900, motion }, [], {}, { fires: 1 })).toBe('tired');
  }
  expect(face({ mood: 900, motion: 'exhausted' }, [], { goaded: 80 })).toBe('tired');
});

test('a beast that is not well tells first what is wrong, or what it misses', () => {
  const causes = [
    { cause: 'fed', weight: 60 },
    { cause: 'balance', weight: -30 },
    { cause: 'memory', weight: -20 },
  ] as const;
  const told = (changes: Partial<BeastHud>) =>
    reasonsOf(beast(changes), []).map(({ cause, sign }) => `${sign} ${cause}`);
  expect(told({ causes: [...causes], misses: 'soothed' })).toEqual(['bad balance', 'bad memory', 'good fed']);
  expect(told({ causes: [causes[0]], misses: 'soothed' })).toEqual(['none soothed', 'good fed']);
  expect(told({ causes: [causes[0]], misses: 'fed' }), 'never both').toEqual(['none fed']);
  expect(told({ causes: [...causes], mood: 700, misses: 'soothed' })).toEqual([
    'good fed',
    'bad balance',
    'bad memory',
  ]);
  const grudge = reasonsOf(beast({ causes: [causes[2]], grudge: 'no_rest' }), []);
  expect(grudge).toMatchObject([{ text: 'asked in vain for a rest' }]);
});

test('while it is angry, what made it so stands first, and kindness only after that', () => {
  const told = (changes: Partial<BeastHud>) =>
    reasonsOf(beast(changes), ANGRY).map(({ sign, text }) => `${sign} ${text}`);
  const kindness = { cause: 'memory', weight: 90 } as const;
  const hungry = { cause: 'fed', weight: -60 } as const;
  const cold = { cause: 'cold', weight: -90 } as const;
  // The fight is long over and the mood is good again, the anger is not.
  expect(told({ mood: 700, causes: [kindness], offence: 'blows' })).toEqual([
    'bad was struck by our enemies',
    'good remembers a kindness',
  ]);
  // What still holds is told once, and not as something of the past.
  expect(told({ causes: [cold, hungry, kindness], offence: 'hunger' })).toEqual([
    'bad is hungry',
    'bad is cold',
    'good remembers a kindness',
  ]);
  const stings = { cause: 'memory', weight: -40 } as const;
  expect(told({ causes: [stings], offence: 'blows', grudge: 'wounds' })).toEqual(['bad has not forgotten the blows']);
  // A save from before the beast knew.
  expect(told({ mood: 700, causes: [kindness] })[0]).toBe('bad has not calmed down yet');
});

test('comparing plain data goes all the way down', () => {
  expect(same({ a: [1, { b: null }] }, { a: [1, { b: null }] })).toBe(true);
  expect(same({ a: [1, { b: null }] }, { a: [1, { b: 0 }] })).toBe(false);
  expect(same([1, 2], [1, 2, 3])).toBe(false);
  expect(same(null, {})).toBe(false);
});

test('nobody skips the end of a journey with the keys that were to save the beast', () => {
  for (const key of ['s', 'Enter', null]) expect(endsMoment(key, 2_400, 2_500), String(key)).toBe(false);
  for (const key of ['s', 'c', 'r', '3']) expect(endsMoment(key, 3_000, 2_500), key).toBe(false);
  for (const key of [' ', 'Enter', 'Escape', null]) expect(endsMoment(key, 3_000, 2_500), String(key)).toBe(true);
  // The flight at the beginning ends with whatever is pressed.
  expect(endsMoment('s', 0, null)).toBe(true);
});

test('the interface is enlarged by whole numbers that leave enough room', async () => {
  vi.stubGlobal('innerWidth', 1920);
  vi.stubGlobal('innerHeight', 1080);
  vi.stubGlobal('devicePixelRatio', 1);
  vi.stubGlobal('addEventListener', () => {});
  const { fitScale, layout } = await import('../../web/src/ui/scale');
  expect(layout.get()).toEqual({
    scale: 2,
    width: 960,
    height: 540,
    compact: false,
    low: false,
    flat: false,
    cramped: false,
    bar: 108,
  });
  expect([fitScale(1366, 768), fitScale(2560, 1440), fitScale(3840, 2160)]).toEqual([2, 3, 4]);
  // A laptop whose browser takes a part of the screen, and windows in which only the smallest step fits.
  expect([fitScale(1280, 720), fitScale(1366, 650), fitScale(1024, 600), fitScale(600, 900)]).toEqual([2, 2, 1, 1]);
  vi.unstubAllGlobals();
});

test('an encounter stands beside the town only where it leaves the head of the beast free', async () => {
  const lowIn = async (width: number, height: number) => {
    vi.resetModules();
    vi.stubGlobal('innerWidth', width);
    vi.stubGlobal('innerHeight', height);
    vi.stubGlobal('devicePixelRatio', 1);
    vi.stubGlobal('addEventListener', () => {});
    return (await import('../../web/src/ui/scale')).layout.get().low;
  };
  expect([await lowIn(1920, 1080), await lowIn(1920, 1200), await lowIn(3840, 2160)]).toEqual([false, false, false]);
  // A browser with its bars on the same screen, a screen without room at the side, a small laptop.
  expect([await lowIn(1920, 940), await lowIn(2560, 1440), await lowIn(1366, 768)]).toEqual([true, true, true]);
  vi.unstubAllGlobals();
});

test('advice in a warning is one short line and names the key', () => {
  const both = [true, false];
  for (const kind of FOE_KIND)
    for (const armed of both)
      for (const ahead of both)
        for (const lies of both)
          for (const strong of both) {
            const advice = t.war.advice(kind, { armed, ahead, lies, strong });
            expect(advice.length, advice).toBeLessThanOrEqual(42);
            expect(advice).toMatch(/\([A-Z]\)/);
            // It neither walks nor tosses nor shakes itself, and a stomp is only a kick.
            if (lies) expect(advice).not.toMatch(/\([VGRWQ]\)|Stomp/);
            // Whoever is told to hurry on the last of its strength breaks down.
            if (!strong) expect(advice).not.toContain('(R)');
            // Whoever follows it does not send the defenders away.
            if (armed) expect(advice).not.toContain('(M)');
          }
  // Before a chain holds, haste only tires the beast.
  const cart = { ahead: false, lies: false, strong: true };
  expect(t.war.advice('cart', { ...cart, armed: false })).toBe('It throws chains. Call to arms (M).');
  expect(t.war.advice('cart', { ...cart, armed: true })).toBe('Once a chain holds, hurry (R).');
  // Nobody is told to rest until the Frost is here as well.
  const tired = { ...cart, armed: true, strong: false };
  expect(t.war.advice('cart', tired)).toContain('rest (Q)');
  expect(t.war.advice('cart', { ...tired, chased: true })).toBe('The Frost is close: walk on (E).');
  expect(t.unchain({ lasts: true, tears: false })).toContain('(R)');
  for (const tears of both) expect(t.unchain({ lasts: false, tears })).not.toContain('(R)');
  expect([t.war.remedy(false, true), t.war.remedy(true, true), t.war.remedy(true, false)]).toEqual([
    'Call to arms (M).',
    'Shake them off (G).',
    '',
  ]);
});

test('while the beast lies there worn out nothing advises a step, a rest or a blow', () => {
  // These have an answer of their own for it, see Alerts.tsx.
  const { beast_tired: _tired, frost_near: _frost, attack: _attack, ...remedies } = t.remedies;
  for (const [code, usual] of Object.entries(remedies)) {
    const told = t.remediesLying[code as AlertCode] ?? usual;
    expect(told, `${code} needs words of its own in remediesLying`).not.toMatch(/\([QWERVG]\)/);
  }
});

test('an icon is found by its name, whatever sheet it is on', () => {
  expect([sheetOf('wood'), sheetOf('meadow'), sheetOf('wyrm')]).toEqual([
    iconSheets.game,
    iconSheets.menu,
    iconSheets.war,
  ]);
  const names = Object.values(iconSheets).flatMap(({ tags }) => Object.keys(tags));
  const twice = names.filter((name, i) => names.indexOf(name) !== i);
  // The second hound is the same picture. Nobody asks for the second stomp.
  expect(twice, 'an icon with a name that another sheet has already is never shown').toEqual(['stomp', 'hound']);
});

const DEEP: NonNullable<AlertFacts['deep']> = {
  over: 60,
  time: '0:30',
  patient: false,
  waits: '0:31',
  takes: '4 wood',
  pieces: 4,
  hurt: 0,
  tears: null,
  chokes: '2%',
  out: null,
  wave: null,
  holds: false,
  still: false,
  lies: false,
};
const FACTS: AlertFacts = {
  beast: 'Bramble',
  lean: 0,
  rises: 0,
  person: null,
  count: 0,
  aboard: 0,
  building: null,
  missing: [0, 0, 0, 0],
  worst: false,
  lift: 'gone',
  awake: false,
  fever: null,
  edge: null,
  hosts: false,
  deep: null,
  swims: null,
  brief: false,
};

test('a load is seen to cost from the point where it does', () => {
  expect(toneOfLoad(680, 0)).toBe('good');
  expect([toneOfLoad(790, 260), toneOfLoad(950, 700), toneOfLoad(1010, 900)]).toEqual(['fair', 'heavy', 'poor']);
});

test('whatever cannot stand on a deck is not told to build one', () => {
  expect(`${t.build.noRoom(2, true)} ${t.build.makeRoom(true)}`).toBe(
    'It needs two free places side by side on the back, and there are none. Move something up to a High Deck.',
  );
  expect(`${t.build.noRoom(2, false)} ${t.build.makeRoom(false)}`).toBe(
    'It needs two free places side by side, and there are none. Build a High Deck, or move something.',
  );
});

test('a warning about the Frost and one about the lift say how bad it is', () => {
  expect([false, true].map((worst) => t.alerts.frost_near({ ...FACTS, worst }))).toEqual([
    'The Frost is close',
    t.belt.frostHere,
  ]);
  expect(t.alerts.no_lift({ ...FACTS, missing: [4, 0, 0, 0] })).toBe('No Rope Lift, and 4 wood missing');
  expect(t.alerts.no_lift({ ...FACTS, lift: 'broken' })).toBe('The Rope Lift is broken');
  expect(t.remediesLift.broken).toContain('even without wood');
  for (const text of Object.values(t.remediesLying)) expect(text).not.toMatch(/\([QWR]\)/);
});

test('a hint never comes while the Frost is close, and the one about fire comes before that', () => {
  const hud = (lead: number) =>
    ({
      frost: { lead },
      fever: null,
      deeds: { burn: { blocked: null } },
      alerts: [],
      load: { lean: 300, weakness: 0 },
      people: { jobs: [] },
      beast: { wish: null },
      route: { sites: [], marks: [] },
      war: { wounded: 0, here: [] },
      sky: { part: 'day', weather: null },
    }) as unknown as Hud;
  const due = (lead: number, seen: Parameters<typeof dueHint>[2] = [], beginner = false) =>
    dueHint(hud(lead), false, seen, beginner);
  expect([due(2_000), due(900), due(700), due(440), due(0)]).toEqual(['tilt', 'close', 'burn', null, null]);
  expect([due(900, ['close']), due(700, ['burn'])]).toEqual(['tilt', 'close']);
  expect(due(700, ['close', 'burn'])).toBe('tilt');
  // The first steps speak of the beam themselves, but never of the fire.
  expect([due(2_000, [], true), due(700, [], true)]).toEqual([null, 'burn']);
});

test('whoever is short of hands is told how to send some, but not in the middle of a fight', () => {
  const due = (code: string, armed = false) =>
    dueHint(
      {
        frost: { lead: 2_000 },
        fever: null,
        deeds: { burn: { blocked: null, wood: 25 } },
        stores: { amounts: [0, 0, 0, 0] },
        alerts: [{ code, level: 2 }],
        load: { lean: 0, weakness: 0 },
        people: { jobs: [], next_bed: 'tent' },
        beast: { wish: null, demand: null, motion: 'walking' },
        route: { sites: [], marks: [] },
        war: { wounded: 0, here: armed ? [{ kind: 'reaver', count: 2 }] : [], coming: null, wyrm: null },
        hounds: { count: 0, coming: null },
        sky: { part: 'day', weather: null },
      } as unknown as Hud,
      false,
      [],
    );
  expect([due('no_builders'), due('idle'), due('leaning')]).toEqual(['hands', 'hands', null]);
  expect(due('idle', true)).toBeNull();
});

test('whoever has no room but wood is told what can be done with it, once the next fire is paid for', () => {
  const due = (wood: number, next_bed: NextBed) =>
    dueHint(
      {
        frost: { lead: 2_000 },
        fever: null,
        deeds: { burn: { blocked: null, wood: 25 } },
        stores: { amounts: [wood, 0, 0, 0] },
        alerts: [],
        load: { lean: 0, weakness: 0 },
        people: { jobs: [], next_bed },
        beast: { wish: null },
        route: { sites: [], marks: [] },
        war: { wounded: 0, here: [] },
        sky: { part: 'day', weather: null },
      } as unknown as Hud,
      false,
      [],
    );
  expect([due(41, 'improve'), due(40, 'improve'), due(90, 'tent')]).toEqual(['improve', null, null]);
});

test('nobody learns what to do when the sleepers get up where none of them gets up any more', () => {
  const due = (lull: Lull | null) =>
    dueHint(
      {
        frost: { lead: 2_000 },
        fever: null,
        deeds: { burn: { blocked: null, wood: 25 } },
        stores: { amounts: [0, 0, 0, 0] },
        alerts: [{ code: 'stirring', level: 2 }],
        load: { lean: 0, weakness: 0 },
        people: { jobs: [], next_bed: 'tent' },
        beast: { wish: null },
        route: { sites: [], marks: [] },
        war: { wounded: 0, here: [] },
        sky: { part: 'day', weather: null },
        land: { gauge: 'stir', awake: false, over: false, lull },
      } as unknown as Hud,
      false,
      ['ear'],
    );
  expect([due(null), due('border')]).toEqual(['hush', null]);
});

test('the book tells what became of the calf', () => {
  expect(linesOf(['well_passed', 'calf_fed'], [])).toEqual([t.book.deeds.well_passed, 'We fed the calf.']);
  expect(linesOf(['calf_fed', 'calf_fed'], ['calf_dies'])).toEqual([
    'We fed the calf. It was killed beside us.',
    'We fed the calf.',
  ]);
});

test('in the middle of a fight every line is short enough to be read', () => {
  // As many bold letters as fit beside the beast.
  const most = 25;
  const deep = { ...DEEP, time: null, wave: '0:12' };
  const calls = { count: 3, calls: null, holds: false };
  const told = [
    t.alerts.edge({ ...FACTS, brief: true, edge: calls }),
    t.alerts.edge({ ...FACTS, brief: true, edge: { ...calls, holds: true } }),
    t.alerts.edge({ ...FACTS, brief: true, edge: { ...calls, calls: '0:12' } }),
    t.alerts.deep({ ...FACTS, brief: true, deep }),
    t.alerts.deep({ ...FACTS, brief: true, deep: { ...deep, holds: true } }),
    t.alerts.deep({ ...FACTS, brief: true, deep: DEEP }),
    t.alerts.stirring({ ...FACTS, brief: true }),
    t.alerts.stirring({ ...FACTS, brief: true, awake: true }),
    t.shakenBriefly(0, 1, 15),
    t.shakenBriefly(2, 0, 15),
    t.shakenBriefly(2, 3, 15),
    t.shakenBriefly(0, 0, 15),
    t.shakenBriefly(0, 0, 0),
  ];
  expect(told).toEqual([
    'Hold on (X), keep walking',
    'Good. Keep walking.',
    'The wood will call us',
    'Hold on (X), keep walking',
    'Next wave: 0:12',
    'Too heavy for the deep',
    'Something turns over',
    'They are awake',
    '1 thrown off, 15 damaged',
    '2 houses gone, 15 damaged',
    '3 of us, 2 houses gone',
    '15 houses damaged',
    'Nothing fell.',
  ]);
  for (const line of told) expect(line.length, line).toBeLessThanOrEqual(most);
});

test('nobody looks back in the way somebody before them did', () => {
  const told: number[] = [];
  for (const id of [3, 3, 10, 5, 4, 0, 1]) {
    expect(told).not.toContain(lookOf(id, told));
    expect(lookOf(id, told)).toBe(lookOf(id, [...told]));
    told.push(lookOf(id, told));
  }
  expect(told).toHaveLength(t.offering.lastLook.length);
  expect(lookOf(9, told)).toBe(9 % told.length);
});

test('a beast that lies worn out tells how long, and what shortens it right now', () => {
  const tired = (rises: number) => t.alerts.beast_tired({ ...FACTS, rises });
  expect([tired(0), tired(265)]).toEqual(['Bramble is worn out', 'Bramble must rest: 0:27']);
  expect(t.raise(['feed', 'scratch'])).toBe('Feed it (F). Scratch it (S). Then it gets up sooner.');
  expect(t.raise([])).not.toContain('(');
});
