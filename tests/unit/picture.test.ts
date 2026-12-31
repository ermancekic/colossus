import { Sprite } from 'pixi.js';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { buildingArt, city, fx, improvedArt } from '../../web/src/assets/manifest';
import { loadSession } from '../../web/src/game/session';
import { Head } from '../../web/src/generated/layout';
import {
  BIOME,
  BUILDING_KIND,
  FOE_ACT,
  FOE_KIND,
  LONE_LIGHT,
  WEATHER,
  type BuildingKind,
  type Weather,
} from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
import { LANDS } from '../../web/src/world/land/lands';
import { People } from '../../web/src/world/life/people';
import { WeatherView } from '../../web/src/world/light/weather';
import { War } from '../../web/src/world/war';
import { type Built, edited, read, type State, underSky } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';
import { stage } from '../support/stage';

const COLUMN = 16_000;
const FULL = 1_000_000;
const RUN = FOE_ACT.indexOf('run');
const save = read('full-town');

let screen: Screen;
beforeAll(async () => {
  await loadSimulation();
  screen = await openScreen();
});

const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
beforeEach(() => errors.mockClear());

/** Two of a kind on the back and one on a deck, if it may stand there, with everybody in or before them. */
function townOf(kind: BuildingKind, change: (built: Built[], state: State) => void = () => {}): GameSession {
  return edited(save, (state) => {
    const [pattern] = state.town.buildings;
    const { width, ground_only, slots, beds } = SPECS.get(kind)!;
    const build = (id: number, built: BuildingKind, col: number, level = 0): Built => ({
      ...pattern!,
      ...{ id, kind: built, col, level, wanted: built === kind ? slots : 0 },
    });
    const three = [build(2, kind, 0), build(3, kind, 4)];
    if (!ground_only) three.push(build(5, kind, 12, 1));
    change(three, state);
    state.town.buildings = [
      build(1, 'hearth', 8),
      ...three,
      build(4, 'deck', 12),
      { ...build(6, 'lift', 18), wanted: 3 },
    ];
    state.people.forEach((person, i) => {
      const { id: at, col, level } = three[i % three.length]!;
      const x = (col - 10) * COLUMN + (width * COLUMN) / 2;
      Object.assign(person, { x, level, place: level ? 'deck' : 'back', job: slots ? at : null });
      person.act = slots ? { Work: { at, x, left: FULL } } : beds ? { Sleep: { at, x } } : { Stand: { left: 300 } };
    });
  });
}
const SPECS = new Map<BuildingKind, GameSession['catalog']['buildings'][number]>();

/** Shows the journey until everybody is where they belong, and notes which buildings are lost from now on. */
function watch(session: GameSession): number[] {
  const lost: number[] = [];
  session.onEvents((events) => {
    for (const event of events) if (event.ev === 'building_lost') lost.push(event.id);
  });
  screen.show(session);
  screen.run(1_000);
  return lost;
}

/** Goes on until so many are lost, and a little longer. */
function runUntil(lost: readonly number[], count: number): void {
  for (let seconds = 0; lost.length < count && seconds < 10; seconds++) screen.run(1_000);
  screen.run(500);
}

describe('the picture goes on when a building is lost with people in it', () => {
  // Whatever fails is left out of the picture and told to the console.
  afterEach(() => expect(errors).not.toHaveBeenCalled());
  beforeAll(() => {
    for (const spec of loadSession(save).catalog.buildings) SPECS.set(spec.kind, spec);
  });
  const kinds = BUILDING_KIND.filter((kind) => kind !== 'hearth');
  const three = (kind: BuildingKind) => (SPECS.get(kind)!.ground_only ? [2, 3] : [2, 3, 5]);

  test.each(kinds)('%s: taken down', (kind) => {
    const session = townOf(kind);
    const lost = watch(session);
    for (const id of [...three(kind), 4]) {
      screen.view.selection.set({ type: 'building', id });
      screen.run(100);
      expect(session.send({ do: 'demolish', building: id }).ok).toBe(true);
      screen.run(300);
    }
    expect(lost).toEqual([...three(kind), 4]);
  });

  test.each(kinds)('%s: burnt down', (kind) => {
    const lost = watch(
      townOf(kind, (built) =>
        built.forEach((building, i) => Object.assign(building, { fire: FULL, hp: 20_000 * (i + 1) })),
      ),
    );
    runUntil(lost, three(kind).length);
    expect(lost).toEqual(three(kind));
  });

  test.each(kinds)('%s: shaken off', (kind) => {
    const lost = watch(
      townOf(kind, (built, { beast }) => {
        for (const building of built) building.hp = 1_000;
        Object.assign(beast, { anger: FULL, motion: 'bristling', motion_age: 50, motion_len: 70 });
      }),
    );
    runUntil(lost, three(kind).length);
    expect(lost.sort()).toEqual(three(kind));
  });
});

describe('a building that is being improved', () => {
  afterEach(() => expect(errors).not.toHaveBeenCalled());
  const KINDS = Object.keys(improvedArt) as (keyof typeof improvedArt)[];
  const HOUSE = 2;

  /** Work has just begun on it, with everybody around it. */
  function improving(kind: BuildingKind): GameSession {
    const session = edited(save, (state) => {
      const [pattern] = state.town.buildings;
      const build = (id: number, built: BuildingKind, col: number): Built => ({ ...pattern!, id, kind: built, col });
      state.town.buildings = [build(1, 'hearth', 8), build(HOUSE, kind, 12), build(3, 'lift', 0)];
      state.stores.amounts = [50, 20, 40, 10];
      for (const person of state.people)
        Object.assign(person, { x: 40_000, level: 0, place: 'back', job: null, act: { Stand: { left: 10 } } });
    });
    screen.show(session);
    screen.run(200);
    expect(session.send({ do: 'improve', building: HOUSE }).ok).toBe(true);
    screen.run(200);
    return session;
  }
  /** Lets them build, and returns the name it gets. */
  function finish(session: GameSession): string {
    for (let seconds = 0; seconds < 90; seconds++) {
      const { improving, name } = session.building(HOUSE)!;
      if (!improving) return name!;
      screen.run(1_000);
    }
    throw new Error('nobody builds');
  }
  /** Its picture. The other lift stands at the tail. */
  const bodyOf = (kind: keyof typeof improvedArt): Sprite =>
    screen.find('town', buildingArt[kind]).find(({ parent }) => parent!.x > 0)!;
  /** Every frame that is to be seen of it within a while. */
  function framesOf(kind: keyof typeof improvedArt): Set<string> {
    const frames = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const { x, y } = bodyOf(kind).texture.frame;
      frames.add(`${x},${y}`);
      screen.run(50);
    }
    return frames;
  }

  test.each(KINDS)('%s: stays in sight, and then has another picture', (kind) => {
    const session = improving(kind);
    const body = bodyOf(kind);
    const old = framesOf(kind);
    finish(session);
    screen.run(500);
    expect(bodyOf(kind), 'what sticks to a building stays there, so it is the very same').toBe(body);
    expect(framesOf(kind).intersection(old).size).toBe(0);
    // Whoever takes up the journey later sees the new one at once.
    screen.show(loadSession(session.save()));
    screen.run(200);
    expect(framesOf(kind).intersection(old).size).toBe(0);
  });

  test.each(KINDS)('%s: burns down and is shaken off like any other', (kind) => {
    const save = improving(kind).save();
    const lost = (change: (house: Built, state: State) => void) => {
      const gone = watch(
        edited(save, (state) =>
          change(
            state.town.buildings.find(({ id }) => id === HOUSE)!,
            state,
          ),
        ),
      );
      runUntil(gone, 1);
      return gone;
    };
    expect(lost((house) => Object.assign(house, { fire: FULL, hp: 20_000 }))).toEqual([HOUSE]);
    const shaken = lost((house, { beast }) => {
      house.hp = 1_000;
      Object.assign(beast, { anger: FULL, motion: 'bristling', motion_age: 50, motion_len: 70 });
    });
    // The only rope holds, whatever happens. This is the second one.
    expect(shaken).toContain(HOUSE);
  });

  test('gets a board with its name, which can be read for a moment and goes with it', () => {
    /** The letters on it. The canvas of this test makes every one of them six pixels wide. */
    const boards = (name: string) =>
      screen.find('above town', { w: 6 * t.called({ kind: 'tent', name }).length + 2, h: 15 });
    const session = improving('tent');
    const name = finish(session);
    screen.run(1_000);
    expect(boards(name)).toHaveLength(1);
    screen.run(6_000);
    expect(boards(name)).toHaveLength(0);

    const other = improving('tent');
    const again = finish(other);
    screen.run(1_000);
    expect(other.send({ do: 'demolish', building: HOUSE }).ok).toBe(true);
    screen.run(200);
    expect(boards(again)).toHaveLength(0);
  });
});

test('a fight under the red moon', () => {
  screen.show(edited(read('battle'), ({ red }) => Object.assign(red, { level: FULL, stage: 3 })));
  screen.run(10_000);
  expect(errors).not.toHaveBeenCalled();
});

/** In the middle of the day, and in the middle of the night. */
describe.each([1_200, 2_800])('the sky %i ticks after dawn', (time) => {
  test.each([undefined, ...WEATHER])('with %s, near the frost and under the red moon', (weather) => {
    const change = (stage: number) => (state: State) => {
      underSky(state, time, weather);
      Object.assign(state.red, { level: (stage * FULL) / 3, stage });
      Object.assign(state.route, { frost_x: state.beast.x - (stage ? 400_000 : 4_000_000) });
    };
    for (const stage of [0, 3]) {
      const session = edited(read('battle'), change(stage));
      expect(session.hud.get().sky).toMatchObject({ night: time > 2_400 ? 1_000 : 0 });
      expect(session.hud.get().sky.weather?.kind).toBe(weather);
      screen.show(session);
      screen.run(4_000);
    }
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('a front', () => {
  /** With its near edge so many units before the beast and its far one so many. */
  const facing = (kind: Weather, from: number, to: number, gust = 90) =>
    edited(save, (state) => {
      underSky(state, 1_200, kind);
      const { x } = state.beast;
      Object.assign(state.sky!.front!, { from: x + 1_000 * from, to: x + 1_000 * to, gust });
      if (from > 0) state.sky!.front!.state = 'Ahead';
    });
  const seen = vi.spyOn(WeatherView.prototype, 'update');
  const weather = () => seen.mock.contexts.at(-1) as WeatherView;

  test.each(WEATHER)('of %s comes, passes over us and leaves us behind', (kind) => {
    for (const [from, to] of [
      [1_500, 1_700],
      [90, 700],
      [-700, 60],
    ] as const) {
      screen.show(facing(kind, from, to));
      screen.run(8_000);
      expect(weather()).toMatchObject({ showing: kind, shown: 1 });
      const { look, wind } = weather();
      expect(look.wind * weather().at(0)).toBeCloseTo(wind, 1);
    }
    // The game has forgotten it by now.
    expect(weather().kind).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  test('is as strong where the beast stands as the game says, and moves as fast', () => {
    const session = facing('rain', 40, 700);
    screen.show(session);
    for (let i = 0; i < 30; i++) {
      screen.run(500);
      const { from, to, power, road } = weather();
      expect(weather().at(0)).toBeCloseTo(power, 1);
      const x = session.frame.current[Head.BeastX]! / 1_000;
      expect(Math.abs(road.from - (from - x))).toBeLessThan(3);
      expect(road.to - road.from).toBeCloseTo(to - from);
    }
    // How fast it goes on without the game is written down a second time in the picture.
    const before = weather().from;
    screen.run(5_000);
    expect(before - weather().from).toBeCloseTo(40, 0);
  });

  test('brings a gust with leaves, but never more than the picture can bear', () => {
    screen.show(facing('storm', -600, 1_200, 30));
    const leaves: number[] = [];
    for (let i = 0; i < 20; i++) {
      screen.run(400);
      leaves.push(screen.find('air', fx.leaf).length);
    }
    expect(Math.max(...leaves)).toBeGreaterThan(15);
    // Together with 230 drops that makes 300.
    expect(Math.max(...leaves)).toBeLessThanOrEqual(70);
    expect(errors).not.toHaveBeenCalled();
  });

  test('of fog is torn open by a roar', () => {
    const session = facing('fog', -600, 600);
    screen.show(session);
    screen.run(500);
    expect(weather().torn.open).toBe(0);
    expect(session.send({ do: 'roar' }).ok).toBe(true);
    screen.run(3_000);
    expect(weather().torn.open).toBeGreaterThan(0.9);
    screen.run(13_000);
    expect(weather().torn.open).toBe(0);
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('the lamps at night', () => {
  const NIGHT = 2_800;
  const at = (time: number, change: (state: State) => void = () => {}) =>
    edited(save, (state) => {
      underSky(state, time);
      change(state);
    });
  const small = () => ['town', 'above town', 'front'].flatMap((layer) => screen.find(layer, city.lamp));
  /** So many burn: small ones and the large ones that hang there by day, too. */
  const burning = () =>
    small().filter(({ texture }) => texture.label === 'lit').length +
    screen.find('town', city.lantern).filter(({ tint }) => tint === 0xffffff).length;

  test('are as many as there are of us, as soon as a journey is loaded', () => {
    const session = at(NIGHT);
    screen.show(session);
    screen.run(100);
    expect(burning()).toBe(session.hud.get().people.count);
  });

  test('hang there by night only', () => {
    screen.show(at(1_000));
    screen.run(500);
    expect(small()).toEqual([]);
    expect(screen.shows('lamps')).toBe(false);
  });

  test('are lit one after the other when it gets dark', () => {
    const counts = [2_205, 2_300, 2_399].map((time) => {
      screen.show(at(time));
      screen.run(100);
      return burning();
    });
    expect(counts[0]).toBeLessThan(3);
    expect(counts[1]).toBeGreaterThan(counts[0]!);
    expect(counts[1]).toBeLessThan(counts[2]!);
  });

  test('go out one by one when somebody dies', () => {
    const session = at(NIGHT);
    screen.show(session);
    screen.run(500);
    const { count } = session.hud.get().people;
    stage(session, { head: { Lamps: count - 1 } });
    screen.run(3_000);
    expect(burning()).toBe(count - 1);
  });

  test('go out for something large below us, and burn again when it is past', () => {
    const passes = (more: object) =>
      at(NIGHT, ({ beast, tales }) => {
        const waits = { kind: 'it_passes', x: beast.x + 320_000, state: 'busy', choice: 0, left: 600, ending: null };
        Object.assign(tales.wayside!, { ...waits, seen: true, age: 0, ...more });
        Object.assign(beast, { speed: 0, motion: 'resting' });
      });
    const session = passes({});
    screen.show(session);
    screen.run(4_000);
    expect(burning()).toBe(0);
    // The horn needs light.
    screen.show(passes({ choice: 1 }));
    screen.run(4_000);
    expect(burning()).toBe(session.hud.get().people.count);
  });

  test('find a place in every town, even in one that has burnt down to its fire', () => {
    const session = at(NIGHT, ({ town }) => (town.buildings = town.buildings.filter(({ kind }) => kind === 'hearth')));
    screen.show(session);
    screen.run(300);
    expect(burning()).toBe(session.hud.get().people.count);
  });

  test('make room for themselves: neither shafts of sunlight nor warm air are painted', () => {
    screen.show(at(1_000));
    screen.run(300);
    expect(['glow', 'light', 'lamps'].map(screen.shows)).toEqual([true, true, false]);
    screen.show(at(NIGHT, ({ route, beast }) => Object.assign(route, { frost_x: beast.x - 4_000_000 })));
    screen.run(300);
    expect(['glow', 'light', 'lamps'].map(screen.shows)).toEqual([false, false, true]);
  });

  test('and the dark reach every corner of a window that has grown', () => {
    screen.show(at(NIGHT));
    screen.run(300);
    const [before] = screen.measure('lamps');
    expect(before).toBeLessThan(3_000);
    try {
      screen.resize(3_000, 1_700);
      screen.run(100);
      const [width, height] = screen.measure('lamps');
      expect(width).toBeGreaterThanOrEqual(3_000);
      expect(height).toBeGreaterThanOrEqual(1_700);
    } finally {
      screen.resize();
    }
  });

  test('are the forty brightest at most', () => {
    const session = at(NIGHT);
    screen.show(session);
    screen.run(300);
    const kind = FOE_KIND.indexOf('reaver');
    stage(session, {
      foes: Array.from({ length: 60 }, (_, i) => ({ Id: 2 * i, Kind: kind, X: 5 * i - 150, Act: RUN, Hp: 2_000 })),
    });
    screen.run(100);
    const lights = screen.count('night', (part) => part instanceof Sprite);
    // The moon is one more.
    expect(lights).toBe(41);
  });
});

describe('a single light on the road ahead', () => {
  test.each(LONE_LIGHT)('%s, from afar until it lies behind us', (kind) => {
    const session = edited(save, (state) => underSky(state, 2_800));
    screen.show(session);
    const light = 1 + LONE_LIGHT.indexOf(kind);
    const { BeastX } = Head;
    for (const ahead of [1_200, 600, 440, 0, -450]) {
      // Whoever comes to a place where nothing is does not see it any more.
      const Light = kind === 'nothing' && ahead < 450 ? 0 : light;
      stage(session, { head: { Light, LightX: session.frame.current[BeastX]! + 1_000 * ahead } });
      screen.run(2_000);
    }
    expect(errors).not.toHaveBeenCalled();
  });
});

test.each(BIOME)('a whole day in the landscape %s', (biome) => {
  for (const time of [0, 150, 1_000, 2_150, 2_300, 2_800, 3_250]) {
    screen.show(
      edited(save, (state) => {
        underSky(state, time);
        state.route.leg.biome = biome;
      }),
    );
    screen.run(1_000);
  }
  expect(errors).not.toHaveBeenCalled();
});

describe('a click', () => {
  // A tent, and above it the scaffold of a deck with everybody in front of it.
  const TENT = 2;
  const SITE = 4;
  const clock = vi.spyOn(performance, 'now');
  /** Units from the beast's centre and the walking line, at 1920x1080 with the camera at home. */
  const click = (x: number, y: number) => {
    screen.click(768 + 2 * x, 968 + 2 * y);
    const chosen = screen.view.selection.get();
    return chosen && 'id' in chosen ? chosen.id : chosen;
  };
  beforeEach(() => {
    screen.show(
      edited(save, (state) => {
        const [pattern] = state.town.buildings;
        const build = (id: number, kind: BuildingKind, col: number): Built => ({ ...pattern!, id, kind, col });
        state.town.buildings = [build(1, 'hearth', 8), build(TENT, 'tent', 12)];
        state.town.buildings.push({ ...build(SITE, 'deck', 12), work_left: FULL, work_total: FULL });
        for (const person of state.people)
          Object.assign(person, { x: 80_000, level: 0, place: 'back', job: null, act: { Stand: { left: 300 } } });
      }),
    );
    screen.view.selection.set(null);
    clock.mockReturnValue(0);
    screen.run(100);
  });

  test('hits a building site easily, even with builders in front of it', () => {
    expect(click(64, -204)).toBe(SITE);
    expect(click(80, -166)).toBe(SITE);
  });

  test('takes the house whose picture it hits, and what lies behind it with the next click', () => {
    expect(click(48, -175)).toBe(TENT);
    // Whoever clicks twice in a hurry means the same.
    clock.mockReturnValue(200);
    expect(click(48, -175)).toBe(TENT);
    clock.mockReturnValue(900);
    expect(click(48, -175)).toBe(SITE);
    clock.mockReturnValue(1_800);
    expect(click(48, -175)).toBe(TENT);
    // Somewhere else it begins anew.
    clock.mockReturnValue(2_700);
    expect(click(48, -185)).toBe(TENT);
  });
});

describe('the zoom', () => {
  /** Screen pixels per art pixel in every picture for so many milliseconds. */
  const during = (ms: number) =>
    Array.from({ length: ms / 50 }, () => {
      screen.run(50);
      return screen.zoom();
    });
  beforeEach(() => {
    screen.show(loadSession(save));
    screen.run(500);
  });
  afterEach(() => {
    screen.view.calm.set(false);
    screen.view.zoom.set(0);
    screen.run(1_000);
  });

  test('glides from one step to the next, and rests on whole pixels', () => {
    expect(screen.zoom()).toBe(2);
    screen.view.zoom.set(1);
    const seen = during(600);
    expect(seen.filter((zoom) => zoom > 2 && zoom < 3).length).toBeGreaterThan(5);
    expect(seen).toEqual(seen.toSorted());
    expect(seen.at(-1)).toBe(3);
    // Whoever changes their mind on the way does not have to wait for the end.
    screen.view.zoom.set(0);
    const back = during(200).at(-1)!;
    screen.view.zoom.set(1);
    expect(during(50)[0]).toBeLessThan(3);
    expect(back).toBeGreaterThan(2);
    expect(during(600).at(-1)).toBe(3);
    expect(errors.mock.calls).toEqual([]);
  });

  test('is there at once for whoever wants less motion, and in a window of another size', () => {
    screen.view.calm.set(true);
    screen.view.zoom.set(1);
    expect(during(50)).toEqual([3]);
    screen.view.calm.set(false);
    screen.resize(2560, 1440);
    expect(during(50)).toEqual([4]);
    screen.resize();
    expect(during(50)).toEqual([3]);
  });
});

describe('what lies hidden under the road', () => {
  const { w, h } = LANDS.meadow.art.finds;
  const found = () => screen.find('finds', { w, h });
  beforeEach(() => {
    screen.show(loadSession(save));
    screen.resize(2560, 1440);
    screen.view.zoom.set(-1);
    screen.run(1_000);
  });
  afterEach(() => {
    screen.view.zoom.set(0);
    screen.resize();
    screen.run(1_000);
  });

  test('is scattered all along it, never one thing on the other', () => {
    const places = found()
      .map((thing) => thing.getBounds())
      .sort((a, b) => a.x - b.x);
    expect(places.length).toBeGreaterThan(5);
    for (const [i, place] of places.slice(1).entries()) expect(place.x).toBeGreaterThan(places[i]!.x + 2 * w);
    // Below the road, and above the lower edge.
    for (const { y } of places) expect([y > 1_100, y + 2 * h < 1_440]).toEqual([true, true]);
  });

  test('stays where it is in the earth while we walk by', () => {
    const at = (thing: Sprite) => Math.round(thing.getBounds().x);
    const before = new Map(found().map((thing) => [thing, at(thing)]));
    screen.run(1_000);
    const moved = found().flatMap((thing) => (before.has(thing) ? [before.get(thing)! - at(thing)] : []));
    // Those that have come into the picture on the other side in the meantime are other things.
    const steps = new Set(moved.filter((step) => step >= 0));
    expect(steps.size).toBe(1);
    expect(errors.mock.calls).toEqual([]);
  });
});

describe('an error in one part of the picture', () => {
  /** The console hears of the same error only once, so every test has one of its own. */
  const fails = (why: string) => () => {
    throw new Error(why);
  };
  let session: GameSession;
  beforeEach(() => {
    session = loadSession(save);
    screen.show(session);
    screen.run(500);
  });

  test('leaves out that part only, and is told once', () => {
    const war = vi.spyOn(War.prototype, 'update');
    const once = fails('once');
    const people = vi.spyOn(People.prototype, 'update').mockImplementationOnce(once).mockImplementationOnce(once);
    const { count } = screen.world.stats;
    screen.run(500);
    expect(screen.world.stats.count).toBe(count + 10);
    expect(war).toHaveBeenCalledTimes(10);
    expect(people).toHaveBeenCalledTimes(10);
    expect(errors).toHaveBeenCalledTimes(1);
    expect(screen.view.broken.get()).toBe(false);
  });

  test('asks for a fresh page if it does not end', () => {
    const people = vi.spyOn(People.prototype, 'update').mockImplementation(fails('always'));
    screen.run(2_000);
    expect(screen.view.broken.get()).toBe(false);
    screen.run(2_000);
    expect(screen.view.broken.get()).toBe(true);
    expect(errors).toHaveBeenCalledTimes(1);
    people.mockRestore();
    // Another journey is not to blame.
    screen.show(loadSession(save));
    expect(screen.view.broken.get()).toBe(false);
  });

  test('does not come back with every picture when an event cannot be shown', () => {
    const hear = vi.spyOn(War.prototype, 'hear').mockImplementation(fails('event'));
    expect(session.send({ do: 'demolish', building: 7 }).ok).toBe(true);
    screen.run(1_000);
    expect(hear.mock.calls.filter(([{ ev }]) => ev === 'building_lost')).toHaveLength(1);
    hear.mockRestore();
  });

  test('of the simulation asks for a fresh page, too', () => {
    const advance = vi.spyOn(session, 'advance').mockImplementation(fails('game'));
    screen.run(4_000);
    expect(screen.view.broken.get()).toBe(true);
    advance.mockRestore();
  });
});
