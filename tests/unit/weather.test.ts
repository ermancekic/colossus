/** What the interface says of the hour and the weather: every time it names is kept, and every advice fits the moment. */
import { beforeAll, describe, expect, test } from 'vitest';
import { DAY } from '../../web/src/generated/layout';
import { WEATHER, type Alert, type Event, type Hud, type Loss, type SkyHud } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
import { hourTip, sleepLine } from '../../web/src/ui/play/hour';
import { callsOf } from '../../web/src/ui/play/Hush';
import { buildingIds } from '../../web/src/ui/play/tables';
import { reasonsOf } from '../../web/src/ui/play/mood';
import { faceOf, roomForFight } from '../../web/src/ui/play/War';
import { byWeight, weatherWorry } from '../../web/src/ui/play/worries';
import { edited, read, underSky } from '../support/journeys';
import { loadSimulation } from '../support/simulation';

type Storm = NonNullable<SkyHud['weather']>;
const STORM: Storm = { kind: 'storm', power: 900, ahead: 0, length: 900, begins: 0, ends: 400, gust: 60, torn: 0 };
const under = (weather: Partial<Storm> | null, beast: object = {}, sway = 300) =>
  ({
    sky: { part: 'day', left: 900, night: 0, weather: weather && { ...STORM, ...weather }, effects: [], circle: null },
    beast: { bracing: false, motion: 'walking', pace: 'steady', ...beast },
    load: { sway },
    people: { on_ground: 0 },
    land: null,
    war: { coming: null, here: [] },
  }) as unknown as Hud;

beforeAll(loadSimulation);

/** The town of a save at this hour, and in the middle of this weather. */
const town = (time: number, weather?: 'storm' | 'rain') =>
  edited(read('full-town'), (state) => {
    // Nobody attacks before the next stretch, and that is far away now.
    state.route.leg.length *= 10;
    underSky(state, time, weather);
  });

describe('a storm among the worries', () => {
  const level = (...of: Parameters<typeof under>) => weatherWorry(under(...of))[0]?.level;

  test('is urgent only in the moment before a gust, and only if it can get hold of something', () => {
    expect(weatherWorry(under(null))).toEqual([]);
    expect([level({ gust: 60 }), level({ gust: 30 }), level({ gust: 30 }, { bracing: true })]).toEqual([2, 3, 2]);
    expect([level({ gust: 30 }, {}, 0), level({ kind: 'rain', gust: null })]).toEqual([1, 1]);
    // Whoever is down there may be on a rope. That is told, but nobody is called for it.
    const climbs = { ...under({ gust: 30 }, {}, 0), people: { on_ground: 1 } } as Hud;
    expect(weatherWorry(climbs)[0]?.level).toBe(2);
    expect(callsOf(climbs)).toEqual([]);
    // It can be seen from far away. There is something to do about it once it is near.
    expect([level({ begins: 500, gust: null }), level({ begins: 200, gust: null })]).toEqual([1, 2]);
  });

  test('calls for the one key that helps, as long as it does', () => {
    expect([callsOf(under({ gust: 60 })), callsOf(under({ gust: 20 }))]).toEqual([[], ['brace']]);
    expect(callsOf(under({ gust: 20 }, { bracing: true }))).toEqual([]);
  });

  test('keeps its place while gusts come and go', () => {
    const alert = (code: Alert['code'], at: number): Alert => ({
      code,
      level: at,
      subject: null,
      people: [],
      buildings: [],
      missing: [0, 0, 0, 0],
    });
    const alerts = [alert('stores_full', 1), alert('food_low', 2), alert('fire', 3), alert('frost_near', 2)];
    const order = (weather: Partial<Storm>) =>
      [...alerts, ...weatherWorry(under(weather))].sort(byWeight).map(({ code }) => code);
    expect(order({ gust: 60 })).toEqual(['frost_near', 'fire', 'weather', 'food_low', 'stores_full']);
    expect(order({ gust: 20 })).toEqual(order({ gust: 60 }));
    // Somebody in the water has less than a minute, and a small screen room for two lines.
    alerts.push(alert('swims', 3));
    expect(order({ gust: 60 }).slice(0, 3)).toEqual(['frost_near', 'swims', 'fire']);
    alerts.pop();
    // Full stores do not hide the fog.
    expect(order({ kind: 'fog', gust: null })).toEqual(['frost_near', 'fire', 'food_low', 'weather', 'stores_full']);
  });
});

test('whoever holds on when the key calls, and lets go afterwards, brings the town through a storm', () => {
  const after = (follows: boolean) => {
    const session = town(900, 'storm');
    let over = false;
    session.onEvents((events) => (over ||= events.some(({ ev }) => ev === 'weather_ends')));
    while (!over) {
      const hud = session.hud.get();
      const calm = (hud.sky.weather?.gust ?? 0) > 40;
      if (follows && callsOf(hud).includes('brace')) session.send({ do: 'brace', on: true });
      else if (hud.beast.bracing && calm) session.send({ do: 'brace', on: false });
      session.advance(100);
    }
    return buildingIds(session).reduce((sum, id) => sum + session.building(id)!.hp, 0);
  };
  expect(after(true)).toBeGreaterThan(after(false) + 500);
});

describe('words for the sky', () => {
  const both = [true, false];

  test('every advice is short, and holding on is only advised against something that can be held', () => {
    for (const kind of WEATHER)
      for (const here of both)
        for (const high of both)
          for (const holds of both)
            for (const heard of both)
              for (const down of both) {
                const advice = t.skies[kind].advice({ here, high, holds, heard, down });
                expect(advice).toMatch(/^[A-Z].*\.$/);
                expect(advice.length, advice).toBeLessThanOrEqual(62);
                if (kind !== 'storm' || (!high && !down)) expect(advice).not.toContain('(X)');
              }
    expect(t.skies.storm.advice({ here: true, high: true, still: true })).not.toContain('(X)');
  });

  test('what is not as usual is told in one sentence, the strongest first', () => {
    const effects = (['rope', 'aim', 'sway', 'pace'] as const).map((what, i) => ({ what, amount: i * 100 - 150 }));
    expect(t.hours.now(effects)).toMatch(/^[A-Z][^.]*, [^.]*, and [^.]*\.$/);
    expect(
      t.hours.now([
        { what: 'recovery', amount: 250 },
        { what: 'sight', amount: -300 },
      ]),
    ).toBe('Nobody sees far and rest gives more.');
    expect(t.hours.now([])).toBe('');
  });

  test('each of our dead has one story, and it ends in the way that one died', () => {
    const told = (Object.keys(t.book.fates) as Loss[]).map((loss) =>
      t.events.evening_circle([{ ev: 'evening_circle', tale: { of: 'dead', name: 'Lowell', loss } }], 'Bramble'),
    );
    expect(new Set(told.map((text) => text.split('. ')[0])).size).toBe(1);
    for (const text of told) {
      expect(text).toMatch(/^They tell .*Lowell.*\. [A-Z].*\.$/);
      expect(text.length, text).toBeLessThanOrEqual(130);
    }
  });

  test('the beast says of the weather what it is', () => {
    const wet = { causes: [{ cause: 'weather', weight: -40 }], misses: null, grudge: null, mood: 500, offence: null };
    const told = (weather?: 'rain') => reasonsOf(wet as unknown as Hud['beast'], [], weather).map(({ text }) => text);
    expect([told('rain'), told()]).toEqual([['is wet to the skin'], ['hates this weather']]);
  });
});

test('in the dark an attack is only torches, and still has its place on the screen', () => {
  const raid = { foes: [], ahead: false, scout: false, ticks: 180, known: false };
  expect(faceOf(raid)).toEqual({ icon: 'fire', title: 'Torches behind us.' });
  expect(faceOf({ ...raid, foes: [{ kind: 'troll', count: 1 }], known: true }).title).toBe('A crag troll!');
  const hud = { war: { coming: raid, here: [], arms: false }, hounds: { count: 0, coming: null } } as unknown as Hud;
  expect(roomForFight(hud)).toBeGreaterThan(0);
});

test('the beast is told to lie down as long as that is still a whole sleep, and to get up again', () => {
  const line = (left: number, sleeps: number, beast: object = {}, part = 'night') =>
    sleepLine({
      sky: { part, left, sleeps },
      beast: { name: 'Bramble', pace: 'steady', motion: 'walking', ...beast },
    } as unknown as Hud);
  const rests = { pace: 'rest', motion: 'resting' };
  expect([line(850, 250), line(500, 250), line(280, 250)]).toEqual([null, t.hours.sleep.last('0:21'), null]);
  expect([line(500, 180, rests), line(500, 0, rests)]).toEqual([
    'Bramble sleeps: 0:18 more',
    'Bramble has slept enough',
  ]);
  // It walks on, there is too little left of the night, it is the last one, or none at all.
  expect([line(500, 0), line(100, 180, rests), line(0, 0, rests), line(500, 0, rests, 'day')]).toEqual([
    null,
    null,
    null,
    null,
  ]);
});

describe('a time that is told is kept', () => {
  /** Ticks until this happens, and what the interface has said right before the first of them. */
  function follow(session: GameSession, told: (hud: Hud) => string, is: (event: Event) => boolean) {
    const [, minutes, seconds] = /(\d+):(\d\d)/.exec(told(session.hud.get()))!;
    let ticks = 0;
    let happened = false;
    session.onEvents((events) => (happened ||= events.some(is)));
    while (!happened && ticks < 9_000) {
      session.advance(100);
      ticks++;
    }
    return { ticks, promised: (Number(minutes) * 60 + Number(seconds)) * 10 };
  }

  test.each([
    ['the night in the morning', 40, 'night'],
    ['the night by day', DAY[0] + 1_500, 'night'],
    ['the night at dusk', DAY[0] + DAY[1] + 120, 'night'],
    ['the dawn at night', DAY[0] + DAY[1] + DAY[2] + 500, 'morning'],
  ] as const)('%s', (_, time, part) => {
    const { ticks, promised } = follow(
      town(time),
      ({ sky, beast }) => hourTip(sky, beast.name),
      (e) => e.ev === 'day_turns' && e.part === part,
    );
    // A second that has begun counts as a whole one.
    expect(promised - ticks).toBeGreaterThanOrEqual(0);
    expect(promised - ticks).toBeLessThan(10);
  });

  test('the gust', () => {
    const gust = ({ sky }: Hud) => t.weather.gust('Storm', t.format.span(sky.weather!.gust!));
    const { ticks, promised } = follow(town(900, 'storm'), gust, (e) => e.ev === 'gust');
    expect(Math.abs(promised - ticks)).toBeLessThan(10);
  });

  test('the rain, and its end', () => {
    const near = edited(read('full-town'), (state) => underSky(state, 900, 'rain', 400));
    const rain = ({ sky }: Hud) => {
      const { begins, ends } = sky.weather!;
      return begins > 0 ? t.weather.comes('Rain', t.format.span(begins)) : t.weather.lasts('Rain', t.format.span(ends));
    };
    for (const what of ['weather_begins', 'weather_ends'] as const) {
      const { ticks, promised } = follow(near, rain, (e) => e.ev === what);
      expect(Math.abs(promised - ticks), `${what} after ${ticks}`).toBeLessThanOrEqual(20);
    }
  });

  test('the sleep of the beast, for whoever lies down in the last moment', () => {
    const night = town(DAY[0] + DAY[1] + DAY[2] + 300);
    const last = () => /\(Q\): 0:(\d\d)/.exec(sleepLine(night.hud.get()) ?? '')?.[1];
    while (last() !== '01') night.advance(100);
    night.send({ do: 'set_pace', pace: 'rest' });
    let sleepless: number | null = null;
    night.onEvents((events) => {
      for (const event of events) if (event.ev === 'day_turns') sleepless = event.sleepless;
    });
    while (sleepless === null) night.advance(100);
    expect(sleepless).toBe(0);
  });

  test('the story by the fire', () => {
    const evening = town(DAY[0] + DAY[1] + 20);
    evening.send({ do: 'set_pace', pace: 'rest' });
    // It counts once the beast really stands.
    for (let i = 0; i < 40; i++) evening.advance(100);
    const { ask, gathers } = t.hours.circle;
    expect(ask).toContain('(Q)');
    const circle = ({ sky }: Hud) => gathers(t.format.span(sky.circle!));
    const { ticks, promised } = follow(evening, circle, (e) => e.ev === 'evening_circle');
    expect(Math.abs(promised - ticks)).toBeLessThan(10);
  });
});
