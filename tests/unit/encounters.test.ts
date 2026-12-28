/** Every encounter: what the simulation asks and what the interface has words and pictures for. */
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { clothes, foes, type SpriteSpec, woe } from '../../web/src/assets/manifest';
import { ENCOUNTER, ENDING, type Encounter } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
import { Noises } from '../../web/src/world/life/noises';
import { SCENERY } from '../../web/src/world/war/tales';
import { edited, read } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';

const save = read('full-town');
let screen: Screen;
beforeAll(async () => {
  await loadSimulation();
  screen = await openScreen();
});

/** The card of this encounter lies open, right before the beast. */
const meet = (kind: Encounter, more: object = {}): GameSession =>
  edited(save, ({ beast, tales }) =>
    Object.assign(tales.wayside!, { kind, x: beast.x + 300_000, state: 'open', seen: true, age: 0, ...more }),
  );

describe.each(ENCOUNTER)('%s', (kind) => {
  test('has as many texts for its answers as it has answers', () => {
    const { encounter } = meet(kind).hud.get();
    expect(encounter, 'the simulation shows its card').toMatchObject({ kind, state: 'open' });
    const [texts, answers] = [t.tales[kind].choices.length, encounter!.choices.length];
    expect(texts, `i18n/tales.ts has ${texts} texts, tuning/tales.rs has ${answers} answers`).toBe(answers);
  });

  test('names only pictures and animations that there are', () => {
    const { art, tag, leaves, cast = [] } = SCENERY[kind];
    for (const name of [tag, leaves])
      if (name) expect(art.tags, `${art.file} has the tag ${name}`).toHaveProperty(name);
    for (const { who, tag: pose } of cast) {
      const clan = (foes as Readonly<Record<string, SpriteSpec>>)[who];
      const tags = { ...(clan ?? clothes[who])?.tags, ...(clan ? {} : woe[who]?.tags) };
      expect(tags, `${who} has the tag ${pose}`).toHaveProperty(pose);
    }
  });

  test('can be seen by the road', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    screen.show(meet(kind));
    screen.run(1_000);
    expect(errors.mock.calls).toEqual([]);
    errors.mockRestore();
  });
});

describe('what becomes of the places in the Fallen City, in the wood and at sea', () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  /** How the names of their endings begin. */
  const PLACES: Partial<Record<Encounter, string>> = {
    indoor_voices: 'voices_',
    book_like_ours: 'book_',
    bell_rope: 'bell_',
    stable: 'stable_',
    weighing_house: 'scales_',
    lazar_house: 'lazar_',
    laid_table: 'table_',
    nobody_dies_here: 'beds_',
    gap_in_the_ring: 'ring_',
    red_caps: 'caps_',
    everything_they_had: 'sunk_',
    good_chair: 'chair_',
    keeps_the_light: 'light_',
    it_passes: 'great_',
  };
  const all = Object.entries(PLACES).flatMap(([kind, name]) =>
    ENDING.filter((ending) => ending.startsWith(name)).map((ending) => [kind as Encounter, ending] as const),
  );

  test.each(all)('%s: %s', (kind, ending) => {
    screen.show(meet(kind, { state: 'over', ending }));
    screen.run(4_000);
    expect(errors.mock.calls).toEqual([]);
  });

  test('as long as the whole city walks past, the view says so, and no card lies on it', () => {
    const { parade } = screen.view;
    screen.show(meet('bell_rope', { state: 'busy', choice: 0, left: 5 }));
    expect(parade.get()).toBe(false);
    screen.run(3_000);
    expect(parade.get()).toBe(true);
    screen.run(45_000);
    expect(parade.get()).toBe(false);
    // Whoever looks at another journey meanwhile has nothing to wait for.
    screen.show(meet('bell_rope', { state: 'over', ending: 'bell_rung' }));
    screen.run(500);
    expect(parade.get()).toBe(true);
    screen.show(meet('stable'));
    expect(parade.get()).toBe(false);
  });

  test('the bell sounds as long as somebody pulls the rope', () => {
    const toll = vi.spyOn(Noises.prototype, 'toll');
    screen.show(meet('bell_rope', { state: 'busy', choice: 0, left: 240 }));
    screen.run(16_000);
    expect(toll.mock.calls.length).toBeGreaterThan(2);
    expect(errors.mock.calls).toEqual([]);
    toll.mockRestore();
    errors.mockRestore();
  });
});
