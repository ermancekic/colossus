/** The table of foes and every one of them in the picture, whatever it does. */
import { beforeAll, describe, expect, test, vi } from 'vitest';
import type { SpriteSpec } from '../../web/src/assets/manifest';
import {
  BODYSLOT_STRIDE,
  BodySlot,
  FOESLOT_STRIDE,
  FoeSlot,
  FRONTSLOT_STRIDE,
  FrontSlot,
  Head,
} from '../../web/src/generated/layout';
import { FOE_ACT, FOE_KIND, PLACE, type FoeAct, type FoeKind } from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';
import { FOE_LOOKS, figureOf } from '../../web/src/world/war/foe-looks';
import { edited, read } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';

const FULL = 1_000_000;
const tagsOf = ({ tags }: SpriteSpec) => Object.keys(tags!);

test('no two foes are equally bad, and the ballista knows whom to aim at', () => {
  const looks = Object.values(FOE_LOOKS);
  const different = (values: (number | null)[]) => new Set(values).size === values.length;
  expect(different(looks.map(({ menace }) => menace)), 'every foe has a menace of its own').toBe(true);
  const bolts = looks.flatMap(({ bolt }) => bolt ?? []);
  expect(different(bolts), 'every foe is worth a different bolt').toBe(true);
});

describe.each(FOE_KIND)('the pictures of the %s', (kind) => {
  const { art } = FOE_LOOKS[kind];

  test('are the same for all its looks, and one of them is its end', () => {
    // Whoever of the Dry has drunk does not lie down in the sand again.
    const first = tagsOf(art[0]).filter((tag) => kind !== 'dry' || tag !== 'rise');
    for (const look of art.slice(1)) expect(tagsOf(look)).toEqual(first);
    const ends = tagsOf(art[0]).filter((tag) => ['die', 'wreck', 'crushed', 'topple'].includes(tag));
    expect(ends, `${art[0].file} has no tag "die", "wreck" or "topple"`).toHaveLength(1);
  });

  const figure = figureOf(kind);
  if (!figure) return;
  test('have a tag for whatever stands in for an act, and frames before its moment', () => {
    const { usual, acts, releases, torch } = figure;
    const lacking = [usual, ...Object.values(acts), ...(torch?.tags ?? [])].filter((tag) => !(tag in art[0].tags!));
    expect(lacking, `tags that ${art[0].file} does not have`).toEqual([]);
    for (const [act, frame] of Object.entries(releases)) {
      const count = art[0].tags![acts[act as FoeAct] ?? act]!;
      expect(frame, `${act} releases at a frame that ${art[0].file} has`).toBeLessThan(count);
    }
  });
});

test('every act looks like something: somebody has a tag for it, or names another one that stands in', () => {
  const shown = new Set<string>(FOE_KIND.flatMap((kind) => tagsOf(FOE_LOOKS[kind].art[0])));
  for (const kind of FOE_KIND) for (const act of Object.keys(figureOf(kind)?.acts ?? {})) shown.add(act);
  // The one shows a body that stands still, the other only a mound of earth.
  for (const act of ['frozen', 'below']) shown.add(act);
  expect(
    FOE_ACT.filter((act) => !shown.has(act)),
    'draw them, or add them to `acts` in foe-looks.ts',
  ).toEqual([]);
});

describe('every foe can be drawn in everything it does', () => {
  let screen: Screen;
  beforeAll(async () => {
    await loadSimulation();
    screen = await openScreen();
  });

  /** One house of each kind, and an arch, right where some of the foes stand. */
  const DOORS = [-120_000, -60_000, 0, 60_000] as const;

  /** The pack is drawn from the tags of its picture alone. All others have something to show for every act. */
  const can = (kind: FoeKind, act: FoeAct) => kind !== 'hound' || act in FOE_LOOKS.hound.art[0].tags!;

  /**
   * A frame of this journey with all of them in it, each in every look and at every place, and one dead of each look.
   * Every other one on the ground stands in the door of a house.
   */
  function crowd({ frame }: GameSession, act: FoeAct, health: number): Int32Array {
    const beastX = frame.current[Head.BeastX]!;
    const looks = FOE_KIND.flatMap((kind) => FOE_LOOKS[kind].art.map((_, look) => ({ kind, look })));
    const foes = looks.filter(({ kind }) => can(kind, act)).flatMap((foe) => PLACE.map((place) => ({ ...foe, place })));
    const start = frame.current.length;
    const bodies = start + foes.length * FOESLOT_STRIDE;
    const fronts = bodies + looks.length * BODYSLOT_STRIDE;
    const next = new Int32Array(fronts + DOORS.length * FRONTSLOT_STRIDE);
    next.set(frame.current);
    [next[Head.FoesAt], next[Head.FoesLen]] = [start, foes.length];
    [next[Head.BodiesAt], next[Head.BodiesLen]] = [bodies, looks.length];
    [next[Head.FrontsAt], next[Head.FrontsLen]] = [fronts, DOORS.length];
    const put = (row: number, slots: Readonly<Record<string, number>>, values: Readonly<Record<string, number>>) => {
      for (const [name, value] of Object.entries(values)) next[row + slots[name]!] = value;
    };
    foes.forEach(({ kind, look, place }, i) => {
      const x = (i % 9) * 30_000 - 120_000;
      put(start + i * FOESLOT_STRIDE, FoeSlot, {
        Id: 1 + PLACE.indexOf(place) + PLACE.length * (look + 2 * FOE_KIND.indexOf(kind)),
        Kind: FOE_KIND.indexOf(kind),
        Look: look,
        Place: PLACE.indexOf(place),
        X: place === 'ground' || place === 'air' ? beastX + x : x,
        H: place === 'air' ? 90_000 : 500,
        Act: FOE_ACT.indexOf(act),
        Dir: i % 2 ? 1 : -1,
        Hp: health,
        Carry: 1,
        Hostile: 1,
      });
    });
    looks.forEach(({ kind, look }, i) => {
      put(bodies + i * BODYSLOT_STRIDE, BodySlot, {
        Id: 10_000 + i + 100 * FOE_ACT.indexOf(act),
        Foe: 1 + FOE_KIND.indexOf(kind),
        Look: look,
        Place: PLACE.indexOf('ground'),
        X: beastX + i * 20_000,
        Dir: 1,
      });
    });
    DOORS.forEach((x, look) => {
      put(fronts + look * FRONTSLOT_STRIDE, FrontSlot, { Id: 1 + look, X: beastX + x, Look: look, Door: beastX + x });
    });
    return next;
  }

  test.each([0, 3])('while the beast is red in stage %i', (stage) => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    const session = edited(read('battle'), ({ red }) => Object.assign(red, { level: (FULL / 3) * stage, stage }));
    // Nothing goes on by itself: every picture shows what is put into it.
    vi.spyOn(session, 'advance').mockImplementation(() => {});
    screen.show(session);
    FOE_ACT.forEach((act, i) => {
      const before = session.frame.current;
      // Every act begins with a heavy blow.
      const current = crowd(session, act, 5 * (FOE_ACT.length - i));
      Object.assign(session.frame, { previous: before, current, alpha: 0.5 });
      screen.run(150);
      expect(
        errors.mock.calls.map(([where, error]) => `${where} ${error}`),
        `somebody cannot be drawn while they do this: ${act}`,
      ).toEqual([]);
    });
    errors.mockRestore();
  });
});
