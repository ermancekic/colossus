import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, test } from 'vitest';
import { plates } from '../../web/src/assets/manifest';
import { createSession } from '../../web/src/game/session';
import { createViewState } from '../../web/src/game/view-state';
import {
  BIOME,
  BUILDING_KIND,
  type Catalog,
  FOE_KIND,
  GOOD,
  type Hud,
  JOB,
  WEATHER,
} from '../../web/src/generated/types';
import type { GameSession } from '../../web/src/sim/contract';
import { pageAbout } from '../../web/src/ui/guide/about';
import { type Entry, type EntryId, type Pages, pagesOf } from '../../web/src/ui/guide/entries';
import { figuresOf, PAGE, TILE } from '../../web/src/ui/guide/pictures';
import { loadSimulation } from '../support/simulation';

let session: GameSession;
let catalog: Catalog;
let pages: Pages;
let all: readonly Entry[];
const page = (id: EntryId) => all.find((entry) => entry.id === id)!;
const linksOf = ({ rows }: Entry) => rows.flatMap(({ links = [] }) => links);

beforeAll(async () => {
  await loadSimulation();
  session = createSession({ seed: 'guide', beast_name: 'Heather', known: [] });
  catalog = session.catalog;
  pages = pagesOf(catalog);
  all = Object.values(pages).flat();
});

describe('the field guide', () => {
  test('knows everything there is', () => {
    const ids = all.map(({ id }) => id);
    expect(new Set(ids).size, 'no page twice').toBe(ids.length);
    const wanted = [
      ...BUILDING_KIND.map((kind) => `town/${kind}`),
      ...GOOD.map((good) => `goods/${good}`),
      ...JOB.map((job) => `people/${job}`),
      ...BIOME.map((biome) => `lands/${biome}`),
      ...FOE_KIND.map((foe) => `foes/${foe}`),
      ...WEATHER.map((weather) => `sky/${weather}`),
    ];
    expect(wanted.filter((id) => !(ids as string[]).includes(id))).toEqual([]);
  });

  test('has no way that leads nowhere, or back to where it began', () => {
    const lost = all.flatMap((entry) =>
      linksOf(entry).filter(({ to, name }) => to === entry.id || !page(to) || name.length === 0),
    );
    expect(lost).toEqual([]);
  });

  test('says little, and in few lines', () => {
    const tooLong = all.flatMap(({ id, name, text, tip = '', facts, rows }) => [
      ...(name.length > 20 ? [`${id}: ${name}`] : []),
      ...(text.length > 135 ? [`${id}: ${text.length} letters`] : []),
      ...(tip.length > 95 ? [`${id}: tip of ${tip.length} letters`] : []),
      // They stand beside the picture, each on one line.
      ...facts.filter((fact) => fact.text.length > 24).map((fact) => `${id}: ${fact.text}`),
      ...rows.filter((row) => (row.text?.length ?? 0) > 170).map((row) => `${id}: ${row.text}`),
    ]);
    expect(tooLong).toEqual([]);
  });

  test('tells the same on both sides', () => {
    const goesTo = (from: Entry, to: EntryId) => linksOf(from).find((link) => link.to === to);
    for (const { bond, helpers, helped } of catalog.bonds)
      for (const [one, other] of helpers.flatMap((a) => helped.map((b) => [a, b] as const))) {
        const [there, back] = [
          goesTo(page(`town/${one}`), `town/${other}`),
          goesTo(page(`town/${other}`), `town/${one}`),
        ];
        expect(there?.note, `${bond}: ${one} and ${other}`).toBeTruthy();
        expect(back?.note).toBe(there!.note);
      }
    for (const { biome, yields, foes } of catalog.lands) {
      const land = page(`lands/${biome}`);
      for (const [i, good] of GOOD.entries()) {
        expect(goesTo(land, `goods/${good}`)?.plenty).toEqual(yields[i]);
        const grows = goesTo(page(`goods/${good}`), `lands/${biome}`);
        expect(grows?.plenty, `${good} in ${biome}`).toEqual(yields[i]![1] > 0 ? yields[i] : undefined);
      }
      for (const foe of FOE_KIND) {
        expect(Boolean(goesTo(land, `foes/${foe}`)), `${foe} in ${biome}`).toBe(foes.includes(foe));
        expect(Boolean(goesTo(page(`foes/${foe}`), `lands/${biome}`))).toBe(foes.includes(foe));
      }
    }
  });

  test('tells whom nobody has to fight how to stop them', () => {
    // Whoever has no weapon against them finds something else there.
    for (const foe of FOE_KIND) {
      const { rows, tip } = page(`foes/${foe}`);
      expect(rows.some(({ label }) => label === 'What helps') || foe === 'dry', foe).toBe(true);
      expect(tip, foe).toBeTruthy();
    }
  });
});

describe('the pictures of the guide', () => {
  const folder = fileURLToPath(new URL('../../web/public/assets/guide/', import.meta.url));

  test('are all there, in their size, and every one is shown somewhere', () => {
    const files = readdirSync(folder).sort();
    expect(files).toEqual(
      Object.keys(plates)
        .map((name) => `${name}.png`)
        .sort(),
    );
    for (const file of files) {
      // They have a palette, so only their head is read.
      const head = readFileSync(folder + file);
      expect([head.readUInt32BE(16), head.readUInt32BE(20)], file).toEqual([PAGE.w, PAGE.h]);
    }
    const shown = new Set(
      all.flatMap(({ picture, tile }) => [picture, tile].map((one) => 'plate' in one && one.plate)),
    );
    expect(Object.keys(plates).filter((name) => !shown.has(name as keyof typeof plates))).toEqual([]);
  });

  test('stand on their stage, and do something they can do', () => {
    for (const { id, picture, tile } of all) {
      for (const { spec, tag } of figuresOf([{ picture, tile }]))
        expect(tag ? Object.keys(spec.tags!) : [undefined], `${id}: ${spec.file}`).toContain(tag);
      if ('plate' in tile) {
        expect(tile.at[0] + TILE.w, id).toBeLessThanOrEqual(PAGE.w);
        expect(tile.at[1] + TILE.h, id).toBeLessThanOrEqual(PAGE.h);
      }
      if ('plate' in picture) continue;
      const { scale, figures } = picture;
      const wide = figures.reduce((sum, { spec }) => sum + (spec.w + 6) * scale, 0);
      // A little may be cut off at both ends, no more.
      expect(wide, `${id} is as wide as the page`).toBeLessThanOrEqual(PAGE.w + 32);
      for (const { spec, lift = 0 } of figures)
        expect((spec.h + lift) * scale, `${id}: ${spec.file} is as high as the page`).toBeLessThanOrEqual(PAGE.h - 20);
    }
  });
});

describe('F1', () => {
  const about = (selection: Parameters<ReturnType<typeof createViewState>['selection']['set']>[0], war = {}) => {
    const view = createViewState();
    view.selection.set(selection);
    const hud = { war: { here: [], coming: null, ...war } } as unknown as Hud;
    return pageAbout({ ...sight, hud: { get: () => hud } } as unknown as GameSession, view);
  };
  const sight = {
    building: (id: number) => (id === 1 ? { kind: 'store' } : null),
    resident: (id: number) => ({ job: id === 1 ? 'cook' : null }),
    site: (id: number) => ({ good: id === 1 ? 'stone' : null }),
  };

  test('opens the guide at what is chosen', () => {
    expect(about({ type: 'beast' })).toBe('beast/mood');
    expect(about({ type: 'building', id: 1 })).toBe('town/store');
    expect(about({ type: 'resident', id: 1 })).toBe('people/cook');
    expect(about({ type: 'resident', id: 2 })).toBe('people/builder');
    expect(about({ type: 'site', id: 1 })).toBe('goods/stone');
    expect(about({ type: 'site', id: 2 })).toBe('goods/people');
    const view = createViewState();
    view.placing.set({ kind: 'kettle', col: null, level: 0 });
    expect(pageAbout(session, view)).toBe('town/kettle');
  });

  test('opens it at whoever comes, unless nobody can tell who that is', () => {
    expect(about(null, { here: [{ kind: 'troll', count: 1 }] })).toBe('foes/troll');
    expect(about(null, { coming: { foes: [{ kind: 'crow', count: 5 }] } })).toBe('foes/crow');
    expect(about(null, { coming: { foes: [] } })).toBe(null);
    expect(about(null)).toBe(null);
    expect(about({ type: 'building', id: 2 }), 'it has just been thrown off').toBe(null);
  });

  test('always finds a page', () => {
    const chosen = [
      about({ type: 'beast' }),
      about({ type: 'resident', id: 1 }),
      about({ type: 'site', id: 2 }),
      about(null, { here: [{ kind: 'old_heron', count: 1 }] }),
    ];
    for (const id of chosen) expect(page(id!), id!).toBeDefined();
  });
});
