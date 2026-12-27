/** The Dune Sea in the picture. */
import type { Container, Sprite } from 'pixi.js';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { bones, foes, people, sites } from '../../web/src/assets/manifest';
import { Head } from '../../web/src/generated/layout';
import {
  ENDING,
  FOE_ACT,
  FOE_KIND,
  MARK_KIND,
  PLACE,
  type Encounter,
  type FoeAct,
} from '../../web/src/generated/types';
import { FirstLight } from '../../web/src/world/light/first-light';
import type { Hours } from '../../web/src/world/light/hours';
import type { Moment } from '../../web/src/world/scene';
import { edited, read, type State, underSky } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';
import { stage } from '../support/stage';

let screen: Screen;
beforeAll(async () => {
  await loadSimulation();
  screen = await openScreen();
});

test('a vault of four ribs stands over the shade, and goes when nobody can see it any more', () => {
  const session = edited(read('full-town'), () => {});
  const Kind = MARK_KIND.indexOf('ribs');
  stage(session, { marks: [{ Kind, X: 0, Width: 240 }] });
  screen.show(session);
  screen.run(100);
  expect(screen.find('front', bones.ribNear).map(({ x }) => x)).toEqual([-153, -71, 5, 88]);
  // Each vertebra lies on the one left of it.
  const spine = screen.find('air', bones.ribSpine).map(({ x }) => x);
  expect(spine).toEqual([-120, -40, 40, 120]);
  stage(session, { marks: [{ Kind, X: 900, Width: 240 }] });
  screen.run(100);
  expect(screen.find('air', bones.ribSpine).filter(({ visible }) => visible)).toEqual([]);
  stage(session, {});
  screen.run(100);
  expect(screen.find('air', bones.ribSpine)).toEqual([]);
});

test('no rib and no vertebra looks like the one beside it, and the next vault begins the other way round', () => {
  const session = edited(read('full-town'), () => {});
  const Kind = MARK_KIND.indexOf('ribs');
  const marks = [-220, 220].map((X) => ({ Kind, X, Width: 240 }));
  stage(session, { marks });
  screen.show(session);
  screen.run(100);
  for (const [layer, art] of [
    ['front', bones.ribNear],
    ['behind', bones.ribFar],
    ['air', bones.ribSpine],
  ] as const) {
    const looks = screen
      .find(layer, art)
      .sort((a, b) => a.x - b.x)
      .map(({ texture: { frame } }) => `${frame.x} ${frame.y}`);
    const [first, second] = looks;
    expect(first).not.toBe(second);
    expect(looks).toEqual([first, second, first, second, second, first, second, first]);
  }
});

const NOON = 1_200;
const NIGHT = 2_800;
const RIBS = { Kind: MARK_KIND.indexOf('ribs'), X: 0, Width: 240 };
const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
beforeEach(() => errors.mockClear());
afterEach(() => expect(errors.mock.calls).toEqual([]));

/** In the middle of the dunes at some time of the day. */
const dunes = (time: number, change: (state: State) => void = () => {}) =>
  edited(read('full-town'), (state) => {
    underSky(state, time);
    state.route.leg.biome = 'desert';
    change(state);
  });
const everywhere = (part: Container) => part.visible;
/** What goes by this name in a layer, however deep. */
function parts(layer: string, label: string): Container[] {
  const found: Container[] = [];
  const search = (box: Container) => {
    if (box.label === label) found.push(box);
    for (const child of box.children) search(child);
  };
  screen.count(layer, (part) => (search(part), true));
  return found;
}

describe('the shade', () => {
  /** Parts of it that are painted: on the road and in the air. */
  const seen = (time: number, x: number, head = {}) => {
    const session = dunes(time);
    stage(session, { marks: [{ ...RIBS, X: x }], head: { Heat: 0, ...head } });
    screen.show(session);
    screen.run(300);
    return screen.count('shade', everywhere);
  };

  test('is there by day, wherever the ribs are in the picture, and at night there is none', () => {
    expect(seen(NOON, 0)).toBe(2);
    expect(seen(NOON, 400)).toBe(2);
    expect(seen(NOON, 2_000)).toBe(0);
    expect(seen(NIGHT, 0)).toBe(0);
  });

  test('lies under the red moon as well', () => {
    const session = dunes(NOON, ({ red }) => Object.assign(red, { level: 1_000_000, stage: 3 }));
    stage(session, { marks: [RIBS], head: { Heat: 900 } });
    screen.show(session);
    screen.run(1_000);
    expect(screen.count('shade', everywhere)).toBe(2);
  });
});

describe('the Dry', () => {
  const Kind = FOE_KIND.indexOf('dry');
  const dry = (act: FoeAct, X: number, more = {}) => ({ Kind, X, Act: FOE_ACT.indexOf(act), Hp: 1_000, ...more });
  const eyes = () => screen.count('eyes', everywhere);

  test('lie under a mound, and at night one sees their eyes', () => {
    for (const time of [NOON, NIGHT]) {
      const session = dunes(time);
      stage(session, { marks: [RIBS], foes: [dry('lie', -60), dry('lie', 60)], head: { Heat: 0 } });
      screen.show(session);
      // Now and then they blink.
      const open: number[] = [];
      for (let i = 0; i < 10; i++) {
        screen.run(100);
        expect(screen.find('front', bones.mound)).toHaveLength(2);
        open.push(eyes());
      }
      expect(Math.max(...open)).toBe(time === NIGHT ? 2 : 0);
    }
  });

  test('are nothing but eyes far away in the dark, and plain to see beside the beast', () => {
    const session = dunes(NIGHT);
    stage(session, { foes: [dry('walk', 450), dry('walk', 150)], head: { Heat: 0 } });
    screen.show(session);
    screen.run(300);
    const [far, near] = screen.find('front', foes['dry-0']).map(({ alpha }) => alpha);
    expect(far).toBeLessThan(0.2);
    expect(near).toBe(1);
  });

  test('leave a little heap where the sun has got them, but none on a rope', () => {
    const session = dunes(NOON);
    const Place = PLACE.indexOf('back');
    const rope = PLACE.indexOf('rope');
    // On the back places count from the beast.
    const beast = session.frame.current[Head.BeastX]! / 1_000;
    const end = [
      dry('crumble', 200),
      dry('crumble', 40 - beast, { Place }),
      dry('crumble', 90 - beast, { Place: rope }),
    ];
    stage(session, { foes: end, head: { Heat: 0 } });
    const { frame } = session;
    screen.show(session);
    screen.run(300);
    expect(screen.find('behind', foes['dry-0'])).toEqual([]);
    Object.assign(frame, { current: Int32Array.from(frame.current) });
    frame.current[Head.FoesLen] = 0;
    screen.run(300);
    expect(screen.find('behind', foes['dry-0'])).toHaveLength(1);
    expect(screen.find('town', foes['dry-0'])).toHaveLength(1);
    // Up here the wind takes it before long, on the road it lies for a while.
    screen.run(9_000);
    expect(screen.find('town', foes['dry-0'])).toEqual([]);
    expect(screen.find('behind', foes['dry-0'])).toHaveLength(1);
    screen.run(40_000);
    expect(screen.find('behind', foes['dry-0'])).toEqual([]);
  });
});

test('everybody can bear the heat in the picture, and whoever has nothing to do as well', () => {
  const session = dunes(NOON);
  screen.show(session);
  for (const Heat of [0, 400, 1_000, 50]) {
    stage(session, { marks: [RIBS], head: { Heat } });
    screen.run(1_500);
  }
});

describe('a mirage', () => {
  test('quivers without a picture of its own, and comes apart when somebody sees through it', () => {
    const session = dunes(NOON, ({ route, beast }) => {
      const [site] = route.sites;
      route.sites = [{ ...site!, biome: 'desert', kind: 'berries', mirage: true, passed: false, x: beast.x + 400_000 }];
    });
    screen.show(session);
    screen.run(100);
    const things = () => parts('behind', 'mirage').length;
    expect(things()).toBe(1);
    const { frame } = session;
    session.advance = () => {};
    Object.assign(frame, { current: Int32Array.from(frame.current) });
    frame.current[Head.SitesLen] = 0;
    screen.run(500);
    expect(things()).toBe(1);
    screen.run(2_000);
    expect(things()).toBe(0);
  });
});

test('what a sandstorm has left on the road comes out of the sand', () => {
  const session = dunes(NOON, (state) => {
    underSky(state, NOON, 'sandstorm');
    const { x } = state.beast;
    Object.assign(state.sky!.front!, { from: x - 1_190_000, to: x + 10_000 });
    state.route.sites = [];
  });
  let bared = false;
  session.onEvents((events) => (bared ||= events.some(({ ev }) => ev === 'storm_bares')));
  screen.show(session);
  for (let i = 0; i < 60 && !bared; i++) screen.run(200);
  expect(bared).toBe(true);
  // Only a part of its picture at first.
  const whole = () => screen.find('behind', sites['grove-desert-0']).length;
  screen.run(1_000);
  expect(whole()).toBe(0);
  screen.run(5_000);
  expect(whole()).toBe(1);
});

describe('the first light', () => {
  /** What the frame says at some moment of the night. */
  const light = (night: number, dawn: number, rises = true, heat = 0) => {
    const current = new Int32Array(Head.MarksLen + 1);
    [current[Head.Dawn], current[Head.Heat]] = [dawn, heat];
    const first = new FirstLight();
    const frame = { previous: current, current, alpha: 1 };
    first.update({ frame, beastX: 100, dt: 16 } as unknown as Moment, { night, rises } as Hours);
    return first;
  };

  test('runs where the game says, and leaves no night behind it', () => {
    expect(light(0.8, 0).edge).toBe(Infinity);
    expect(light(0.48, 400_000).edge).toBe(300);
    expect(light(0.3, 0).edge).toBe(-Infinity);
  });

  test('has something to do: until then it stays dark', () => {
    expect(light(0.51, 0).dark).toBeGreaterThan(0.8);
    expect(light(1, 0).dark).toBe(1);
  });

  test('is a matter of the dunes and of the morning', () => {
    expect(light(0.3, 0, true, -1)).toMatchObject({ edge: Infinity, dark: 0.3 });
    expect(light(0.3, 0, false)).toMatchObject({ edge: Infinity, dark: 0.3 });
  });

  test('sweeps over the whole picture', () => {
    const session = dunes(3_210);
    const x = session.frame.current[Head.BeastX]!;
    screen.show(session);
    for (let ahead = 600; ahead > -1_200; ahead -= 45) {
      stage(session, { marks: [RIBS], head: { Heat: 0, Dawn: x + 1_000 * ahead } });
      screen.run(100);
    }
    stage(session, { head: { Heat: 0, Dawn: 0 } });
    screen.run(1_000);
  });
});

describe('what becomes of the places in the dunes', () => {
  const PLACES: Partial<Record<Encounter, string>> = {
    somebody_we_know: 'dune_',
    water_seller: 'seller_',
    wrong_direction: 'sled_',
    the_ship: 'ship_',
  };
  const all = Object.entries(PLACES).flatMap(([kind, name]) =>
    ENDING.filter((ending) => ending.startsWith(name)).map((ending) => [kind as Encounter, ending] as const),
  );
  const meet = (kind: Encounter, more: object) =>
    dunes(NOON, ({ beast, tales }) =>
      Object.assign(tales.wayside!, { kind, x: beast.x + 300_000, state: 'over', seen: true, age: 0, ...more }),
    );

  test.each(all)('%s: %s', (kind, ending) => {
    for (const age of [0, 300]) {
      screen.show(meet(kind, { ending, age }));
      screen.run(6_000);
    }
  });

  /** People who stand on the dune, in its layer behind the road. */
  const waving = () => screen.find('behind', people['idle-0']!).filter(({ y }: Sprite) => y < -60).length;

  test('when we look again, there are two of them, and the sand takes both if one of them was ours', () => {
    const after = (ending: string) => {
      screen.show(meet('somebody_we_know', { ending }));
      screen.run(500);
      return waving();
    };
    expect(after('dune_held')).toBe(1);
    expect(after('dune_waved')).toBe(2);
    expect(after('dune_stayed')).toBe(2);
    screen.run(6_000);
    expect(waving()).toBe(0);
  });

  test('the sled goes on its way, unless we have turned it around', () => {
    /** Which way it looks, and units it covers in two seconds. */
    const goes = (ending: string) => {
      screen.show(meet('wrong_direction', { ending, age: 30 }));
      screen.run(100);
      const [sled] = parts('front', 'bent');
      const before = sled!.x;
      screen.run(2_000);
      return [sled!.scale.x, Math.sign(Math.round(sled!.x - before))];
    };
    expect(goes('sled_asked')).toEqual([1, -1]);
    expect(goes('sled_passed')).toEqual([1, -1]);
    expect(goes('sled_turned')).toEqual([-1, 0]);
  });

  test('the sails of the ship fill while we wait beside it, and its shade reaches us', () => {
    screen.show(
      dunes(NOON, ({ beast, tales }) => {
        const waits = { kind: 'the_ship', x: beast.x + 320_000, state: 'busy', choice: 1, left: 400, ending: null };
        Object.assign(tales.wayside!, { ...waits, seen: true, age: 0 });
        Object.assign(beast, { speed: 0, motion: 'resting' });
      }),
    );
    screen.run(8_000);
    // The ship, and both of its sails.
    expect(parts('behind', 'bent').filter(everywhere)).toHaveLength(3);
    expect(screen.count('shade', everywhere)).toBe(2);
  });
});
