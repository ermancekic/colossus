/** Every encounter: what the simulation asks and what the interface has words and pictures for. */
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { clothes, foes, type SpriteSpec, woe } from '../../web/src/assets/manifest';
import { ENCOUNTER, type Encounter } from '../../web/src/generated/types';
import { t } from '../../web/src/i18n';
import type { GameSession } from '../../web/src/sim/contract';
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
const meet = (kind: Encounter): GameSession =>
  edited(save, ({ beast, tales }) =>
    Object.assign(tales.wayside!, { kind, x: beast.x + 300_000, state: 'open', seen: true, age: 0 }),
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
