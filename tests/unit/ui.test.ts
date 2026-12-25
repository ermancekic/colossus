import { expect, test, vi } from 'vitest';
import { FOE_KIND, type Alert, type BeastHud } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import { same } from '../../web/src/ui/hooks';
import { reasonsOf, temperOf } from '../../web/src/ui/play/mood';

test('sentences fit one and several people', () => {
  const lost = (names: string[]) => names.map((name) => ({ ev: 'person_lost', name, loss: 'shaken', x: 0 }) as const);
  expect(t.events.person_lost(lost(['Wren']), 'Bramble')).toBe('Wren was thrown off, and nobody saw where.');
  expect(t.events.person_lost(lost(['Wren', 'Hob']), 'Bramble')).toBe(
    'Wren and Hob were thrown off, and nobody saw where.',
  );
  const done = (['tent', 'house', 'tent'] as const).map((kind, id) => ({ ev: 'building_done', id, kind }) as const);
  expect(t.events.building_done(done, 'Bramble')).toBe('Finished: 2×\u00a0Tent and House.');
  const flees = (...counts: number[]) => counts.map((count) => ({ ev: 'foes_flee', count }) as const);
  expect(t.events.foes_flee(flees(1), 'Bramble')).toBe('They have had enough. One of them runs.');
  expect(t.events.foes_flee(flees(1, 2), 'Bramble')).toBe('They have had enough. 3 of them run.');
});

test('a long list of damage becomes a number with the one that hurts the most', () => {
  const kinds = ['tent', 'deck', 'tent', 'drum', 'house'] as const;
  const damaged = kinds.map((kind, id) => ({ ev: 'building_damaged', id, kind, hp: 300 }) as const);
  expect(t.events.building_damaged(damaged, 'Bramble')).toBe('Damaged: 5 buildings, Drum Tower among them.');
  expect(t.events.building_damaged(damaged.slice(0, 3), 'Bramble')).toBe('Damaged: 2×\u00a0Tent and High Deck.');
});

test('what we take down ourselves tells what came back', () => {
  const taken = (id: number, back: [number, number, number, number]) =>
    ({ ev: 'building_lost', id, kind: 'tent', x: 0, level: 0, thrown: false, back }) as const;
  expect(t.events.building_lost([taken(1, [5, 0, 0, 0]), taken(2, [5, 1, 0, 0])], 'Bramble')).toBe(
    'Taken down: 2×\u00a0Tent. 10 wood and 1 stone back.',
  );
  expect(t.events.building_lost([taken(1, [0, 0, 0, 0])], 'Bramble')).toBe('Taken down: Tent.');
});

test('after a raid the living and the dead are counted, ours by name', () => {
  expect(t.sky.toll({ slain: 1, stolen: 0 }, [])).toBe('1 of them is dead. We are all still here.');
  expect(t.sky.toll({ slain: 5, stolen: 12 }, ['Una', 'Walt'])).toBe(
    'Una and Walt are dead, and 5 of them. They got away with 12 goods.',
  );
  expect(t.sky.toll({ slain: 0, stolen: 0 }, 2)).toBe('We lost 2 people.');
});

test('every tale and every ending fits on its card and names everybody', () => {
  const facts = { beast: 'Bramble', joined: ['Wren', 'Hob'], lost: ['Nell'] };
  const texts = [
    ...Object.values(t.tales).map((tale) => tale.text(facts.beast)),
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
});

/** A beast without a worry, and what is different about it. */
const beast = (changes: Partial<BeastHud>) =>
  ({ motion: 'walking', mood: 500, anger: 0, causes: [], misses: null, grudge: null, ...changes }) as BeastHud;

test('word, bar, face and reasons for the mood say the same', () => {
  const words = [100, 300, 500, 700, 900].map((mood) => temperOf(beast({ mood }), []).word);
  expect(words).toEqual(['Furious', 'Grumpy', 'Calm', 'Content', 'Happy']);
  expect(temperOf(beast({ mood: 450 }), [])).toMatchObject({ value: 450, measure: 'Mood', tone: 'good', face: 'calm' });
  const angry: Alert[] = [
    { code: 'beast_angry', level: 2, subject: null, people: [], buildings: [], missing: [0, 0, 0, 0] },
  ];
  expect(temperOf(beast({ mood: 650, anger: 700 }), angry)).toEqual({
    word: 'Angry',
    value: 700,
    measure: 'Anger',
    tone: 'poor',
    face: 'angry',
  });
});

test('a beast that is not well tells first what is wrong, or what it misses', () => {
  const causes = [
    { cause: 'fed', weight: 60 },
    { cause: 'balance', weight: -30 },
    { cause: 'memory', weight: -20 },
  ] as const;
  const told = (changes: Partial<BeastHud>) => reasonsOf(beast(changes)).map(({ cause, sign }) => `${sign} ${cause}`);
  expect(told({ causes: [...causes], misses: 'soothed' })).toEqual(['bad balance', 'bad memory', 'good fed']);
  expect(told({ causes: [causes[0]], misses: 'soothed' })).toEqual(['none soothed', 'good fed']);
  expect(told({ causes: [causes[0]], misses: 'fed' }), 'never both').toEqual(['none fed']);
  expect(told({ causes: [...causes], mood: 700, misses: 'soothed' })).toEqual([
    'good fed',
    'bad balance',
    'bad memory',
  ]);
  const grudge = reasonsOf(beast({ causes: [causes[2]], grudge: 'no_rest' }));
  expect(grudge).toMatchObject([{ text: 'asked in vain for a rest' }]);
});

test('comparing plain data goes all the way down', () => {
  expect(same({ a: [1, { b: null }] }, { a: [1, { b: null }] })).toBe(true);
  expect(same({ a: [1, { b: null }] }, { a: [1, { b: 0 }] })).toBe(false);
  expect(same([1, 2], [1, 2, 3])).toBe(false);
  expect(same(null, {})).toBe(false);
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
  for (const kind of FOE_KIND)
    for (const armed of [true, false])
      for (const down of [true, false])
        for (const ahead of [true, false]) {
          const advice = t.war.advice(kind, { armed, down, ahead });
          expect(advice.length, advice).toBeLessThanOrEqual(42);
          expect(advice).toMatch(/\([A-Z]\)/);
        }
  // Whoever follows it does not send the defenders away.
  expect(t.war.advice('reaver', { armed: true, down: false, ahead: false })).not.toContain('(M)');
  expect([t.war.remedy(false, true), t.war.remedy(true, true), t.war.remedy(true, false)]).toEqual([
    'Call to arms (M).',
    'Shake them off (G).',
    '',
  ]);
});

test('a beast that lies worn out tells how long, and what shortens it right now', () => {
  const facts = { beast: 'Bramble', lean: 0, person: null, count: 0, aboard: 0, building: null };
  const tired = (rises: number) => t.alerts.beast_tired({ ...facts, missing: [0, 0, 0, 0], rises });
  expect([tired(0), tired(265)]).toEqual(['Bramble is worn out', 'Bramble must rest: 0:27']);
  expect(t.raise(['feed', 'scratch'])).toBe('Feed it (F). Scratch it (S). Then it gets up sooner.');
  expect(t.raise([])).not.toContain('(');
});
