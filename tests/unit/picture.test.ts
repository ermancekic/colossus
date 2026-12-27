import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import type { Sprite } from 'pixi.js';
import { buildingArt, improvedArt } from '../../web/src/assets/manifest';
import { loadSession } from '../../web/src/game/session';
import { BUILDING_KIND, type BuildingKind } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
import { People } from '../../web/src/world/life/people';
import { War } from '../../web/src/world/war';
import { type Built, edited, read, type State } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';

const COLUMN = 16_000;
const FULL = 1_000_000;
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
      screen.find('aboveTown', { w: 6 * t.called({ kind: 'tent', name }).length + 2, h: 15 });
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
