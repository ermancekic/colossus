/** Rules, code and pictures come from different hands: nobody has to wait for a picture to try the rest. */
import { beforeAll, describe, expect, test, vi } from 'vitest';
import { landExtras, meadow, sites } from '../../web/src/assets/manifest';
import { BIOME, SITE_KIND } from '../../web/src/generated/types';
import type { TextureStore } from '../../web/src/world/scene';
import { LANDS, planeOf } from '../../web/src/world/land/lands';
import { pictureOf } from '../../web/src/world/life/sites';
import { edited, read, type State } from '../support/journeys';
import { openScreen, type Screen } from '../support/screen';
import { loadSimulation } from '../support/simulation';

beforeAll(loadSimulation);

test('a landscape borrows from the meadow only what is not drawn yet', () => {
  const textures = { has: ({ file }) => file !== 'land/highland/hills' } as TextureStore;
  expect(planeOf(textures, LANDS.highland, 'hills')).toBe(meadow.hills);
  expect(planeOf(textures, LANDS.highland, 'copse')).toBe(LANDS.highland.art.copse);
});

test('a site has a picture in every landscape: its own, or the one for all of them', () => {
  expect(pictureOf('grove', 'highland', 1)).toBe(sites['grove-highland-1']);
  expect(pictureOf('berries', 'highland', 2)).toBe(sites['berries-0']);
  expect(pictureOf('travellers', 'meadow', 1)).toBe(sites.travellers);
  for (const kind of SITE_KIND)
    for (const land of BIOME)
      for (const look of [0, 1]) expect(pictureOf(kind, land, look), `${kind} ${land} ${look}`).toBeDefined();
});

/** A few steps into the highlands, where the meadow is still in sight, with a grove by the road. */
const crossing = (state: State): void => {
  state.route.before = 'meadow';
  Object.assign(state.route.leg, { biome: 'highland', start: state.beast.x - 90_000 });
  for (const site of state.route.sites) Object.assign(site, { biome: 'highland', kind: 'grove' });
};

describe.each([
  ['a landscape', /land\/highland|grove-highland/],
  ['every single picture', /assets/],
])('while %s is missing', (_, missing) => {
  let screen: Screen;
  beforeAll(async () => {
    const told = vi.spyOn(console, 'info').mockImplementation(() => {});
    screen = await openScreen(missing);
    expect(told.mock.calls.join()).toContain('grove-highland-0');
    told.mockRestore();
  });

  test('the game goes on', () => {
    const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    for (const name of ['full-town', 'battle']) {
      screen.show(edited(read(name), crossing));
      screen.run(5_000);
    }
    expect(errors.mock.calls).toEqual([]);
    expect(screen.view.broken.get()).toBe(false);
    errors.mockRestore();
  });
});

test('the ground behind the frost is as large as the path, or it would not lie where that was', () => {
  for (const { rime } of Object.values(LANDS))
    expect(rime).toMatchObject({ w: landExtras.rime.w, h: landExtras.rime.h });
});
