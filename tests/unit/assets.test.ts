import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';
import * as manifest from '../../web/src/assets/manifest';
import {
  ALL_SPRITES,
  beast,
  buildingArt,
  clothes,
  foes,
  iconSheets,
  improvedArt,
  landExtras,
  plates,
  red,
  scenes,
  sites,
  type SpriteSpec,
  ui,
  war,
  woe,
} from '../../web/src/assets/manifest';
import { BIOME, type Biome, SITE_KIND } from '../../web/src/generated/types';
import { ATLAS_WIDTH } from '../../web/src/world/atlas';
import { LANDS, OVERLAPS, type PlaneName } from '../../web/src/world/land/lands';
import { DEEP_ROWS } from '../../web/src/world/land/layer';
import {
  BOARDS,
  CHIMNEYS,
  HOOKS,
  LANTERNS,
  PERCHES,
  type PicturePoint,
} from '../../web/src/world/life/building-points';
import { pictureOf } from '../../web/src/world/life/sites';
import { FOE_LOOKS } from '../../web/src/world/war/foe-looks';
import { type Pixels, readPng } from '../support/png';

const root = fileURLToPath(new URL('../../web/public/assets/', import.meta.url));

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
interface Sheet {
  frames: { frame: Box; rotated: boolean; trimmed: boolean; sourceSize: { w: number; h: number }; duration: number }[];
  meta: { size: { w: number; h: number }; frameTags: { name: string; from: number; to: number }[] };
}

type SpriteTable = Readonly<Record<string, SpriteSpec>>;

/** Pictures without tags are single files, all others sheets with a description. */
const filesOf = ({ file, tags }: SpriteSpec) => (tags ? [`${file}.sheet.png`, `${file}.sheet.json`] : [`${file}.png`]);

const pictures = new Map<string, Pixels>();
/** All pixels of a file, with all its frames. */
function pixelsOf(spec: SpriteSpec): Pixels {
  const path = filesOf(spec)[0]!;
  let picture = pictures.get(path);
  if (!picture) pictures.set(path, (picture = readPng(root + path)));
  return picture;
}
const sheetOf = ({ file }: SpriteSpec) => JSON.parse(readFileSync(`${root}${file}.sheet.json`, 'utf8')) as Sheet;

function checkSheet(spec: SpriteSpec): void {
  const { w, h, tags = {} } = spec;
  const { frames, meta } = sheetOf(spec);
  const { width, height } = pixelsOf(spec);
  const picture = { w: width, h: height };
  expect(picture, 'the picture is as large as the description says').toEqual({ w: meta.size.w, h: meta.size.h });
  expect(picture.w, 'fits into the atlas, or the game does not start').toBeLessThanOrEqual(ATLAS_WIDTH);

  const found = meta.frameTags.map(({ name, from, to }) => [name, to - from + 1]);
  expect(found, 'tags in order with their number of frames').toEqual(Object.entries(tags));
  expect(frames.length, 'frames').toBe(Object.values(tags).reduce((sum, count) => sum + count, 0));

  for (const [index, { frame, rotated, trimmed, sourceSize, duration }] of frames.entries()) {
    expect({ w: frame.w, h: frame.h }, `size of frame ${index}`).toEqual({ w, h });
    expect({ rotated, trimmed, sourceSize }).toEqual({ rotated: false, trimmed: false, sourceSize: { w, h } });
    expect(frame.x + frame.w, `frame ${index} lies inside the picture`).toBeLessThanOrEqual(picture.w);
    expect(frame.y + frame.h, `frame ${index} lies inside the picture`).toBeLessThanOrEqual(picture.h);
    expect(duration, `duration of frame ${index}`).toBeGreaterThan(0);
  }
}

/**
 * The colors of every project in Pixelator, at most 32 each: the main one, one
 * for the background of each landscape, the red sky and the night. A new landscape
 * brings its own list, under its own name.
 */
const PALETTES = JSON.parse(readFileSync(new URL('../fixtures/palettes.json', import.meta.url), 'utf8')) as Record<
  string,
  string[]
>;
const MOST_COLORS = 32;

function paletteOf(file: string): string {
  if (file === 'red/dome' || file === 'red/moon') return 'red';
  if (file === 'land/night') return 'night';
  if (!file.startsWith('land/') || file === 'land/frost') return 'main';
  // Whatever is there for all landscapes was drawn together with the meadow.
  const [, land, picture] = file.split('/');
  return picture ? land! : 'meadow';
}

/** Many people draw side by side, and all of it has to look as if it came from one hand. */
function checkColors(spec: SpriteSpec): void {
  const name = paletteOf(spec.file);
  const palette = PALETTES[name];
  if (!palette) throw new Error(`tests/fixtures/palettes.json lacks the list "${name}" with the colors of its project`);
  const { data, width } = pixelsOf(spec);
  /** Where each color comes first. */
  const colors = new Map<number, number>();
  for (let i = 0, before = -1; i < data.length; i++) {
    if (data[i] === before) continue;
    before = data[i]!;
    if (!colors.has(before)) colors.set(before, i);
  }
  const wrong = [...colors].flatMap(([color, i]) => {
    const [alpha, hex] = [color >>> 24, hexOf(color)];
    if (alpha === 0 || (alpha === 255 && palette.includes(hex))) return [];
    return [`${hex}${alpha === 255 ? '' : ', half transparent,'} at ${i % width}, ${Math.floor(i / width)}`];
  });
  expect(wrong, `every pixel is empty or has a color of the palette "${name}"`).toEqual([]);
}
const hexOf = (color: number) =>
  `#${[0, 8, 16].map((shift) => ((color >> shift) & 255).toString(16).padStart(2, '0')).join('')}`;

const missing = ALL_SPRITES.filter((spec) => !filesOf(spec).some((file) => existsSync(root + file)));
const drawn = ALL_SPRITES.filter((spec) => !missing.includes(spec));

describe('art matches the manifest', () => {
  test.for(drawn.map((spec) => [spec.file, spec] as const))('%s', ([, spec]) => {
    for (const file of filesOf(spec)) expect(existsSync(root + file), file).toBe(true);
    if (spec.tags) checkSheet(spec);
    else expect(pixelsOf(spec)).toMatchObject({ width: spec.w, height: spec.h });
    checkColors(spec);
  });
});

test('a palette has at most 32 colors, and each of them once', () => {
  for (const [name, colors] of Object.entries(PALETTES)) {
    expect(colors.length, name).toBeLessThanOrEqual(MOST_COLORS);
    expect(new Set(colors).size, name).toBe(colors.length);
  }
});

/** The first row from which on a plane has no hole, or one would look through it at what the planes behind it leave out. */
const DENSE: Partial<Record<PlaneName, number>> = {
  ...{ dome: 0, range: 69, hills: 41, pasture: 26, ground: 2, fore: 23, earth: 0 },
};

describe.each(BIOME)('the planes of the landscape %s', (land) => {
  const planes = Object.entries(LANDS[land].art).filter(([name]) => !/^(props|finds|wonder.*)$/.test(name));
  const here = planes.filter(([, spec]) => drawn.includes(spec));

  test('have no holes where nothing lies behind them', () => {
    const holes = here.flatMap(([name, spec]) => {
      const { data, width } = pixelsOf(spec);
      const from = DENSE[name as PlaneName];
      const hole = from === undefined ? -1 : data.findIndex((color, i) => i >= from * width && color >>> 24 === 0);
      return hole < 0 ? [] : [`${name} has one at ${hole % width}, ${Math.floor(hole / width)}, below row ${from}`];
    });
    expect(holes).toEqual([]);
  });

  test('go on without a seam', () => {
    for (const [, spec] of here) expectNoSeam(spec);
  });

  test('and so does the earth on its way down: nothing below a road is stretched', () => {
    const { earth } = LANDS[land].art;
    const { data } = pixelsOf(earth);
    const depths = { x: 0, y: 0, w: DEEP_ROWS, h: earth.w };
    expectToGoOn(depths, (depth, column) => data[(earth.h - DEEP_ROWS + depth) * earth.w + column], earth.file);
  });

  test('of the last rows of the grass only those are hidden by the earth that are one color', () => {
    const { art, rises } = LANDS[land];
    const { data } = pixelsOf(art.fore);
    const hidden = data.subarray((art.fore.h - rises) * art.fore.w);
    expect(new Set(hidden).size).toBeLessThan(2);
    expect(rises).toBeLessThanOrEqual(OVERLAPS);
  });
});

/** What else is repeated from left to right, some of it with one frame per tile. */
const TILES: readonly [spec: SpriteSpec, tags?: readonly string[]][] = [
  ...new Set(Object.values(LANDS).map(({ rime }) => rime)).values().map((rime): [SpriteSpec] => [rime]),
  [red.dome],
  [foes.chain],
  [war.roadfire, ['light', 'burn', 'die']],
  [ui.band, ['middle']],
  [ui.bandFrost, ['cover']],
  [ui.beltWeather],
  [landExtras.night],
  [ui.barFill, Object.keys(ui.barFill.tags)],
];
test('whatever is laid side by side fits together', () => {
  for (const [spec, tags] of TILES) if (drawn.includes(spec)) expectNoSeam(spec, tags);
});

/** An edge that rises or falls by so many rows from one column to the next goes on, it is not cut off. */
const SLOPE = 2;

/**
 * Where the right edge meets the left one no more may break off than between
 * two columns anywhere in the picture, except for its liveliest hundredth.
 */
function expectNoSeam(spec: SpriteSpec, tags?: readonly string[]): void {
  const { data, width } = pixelsOf(spec);
  const boxes: readonly Box[] = tags ? framesOf(spec, tags) : [{ x: 0, y: 0, w: spec.w, h: spec.h }];
  for (const box of boxes) expectToGoOn(box, (column, row) => data[(box.y + row) * width + box.x + column], spec.file);
}

function expectToGoOn({ w, h }: Box, at: (column: number, row: number) => number | undefined, file: string): void {
  /** Pixels of the next column whose color is not to be found beside them in this one. */
  const breaks = (column: number, next: number) => {
    let count = 0;
    for (let row = 0; row < h; row++) {
      let from = Math.max(0, row - SLOPE);
      const to = Math.min(h - 1, row + SLOPE);
      while (from <= to && at(column, from) !== at(next, row)) from++;
      if (from > to) count++;
    }
    return count;
  };
  const inside = Array.from({ length: w - 1 }, (_, column) => breaks(column, column + 1)).sort((a, b) => a - b);
  const usual = inside[Math.floor(0.99 * (inside.length - 1))]!;
  expect(breaks(w - 1, 0), `${file}: pixels that break off where the end meets the beginning`).toBeLessThanOrEqual(
    usual,
  );
}

function framesOf(spec: SpriteSpec, tags: readonly string[]): Box[] {
  const { frames, meta } = sheetOf(spec);
  return meta.frameTags
    .filter(({ name }) => tags.includes(name))
    .flatMap(({ from, to }) => frames.slice(from, to + 1).map(({ frame }) => frame));
}

test('smoke, birds, strings and lanterns find their places on improved buildings as well', () => {
  const near = (spec: SpriteSpec, { x, y }: PicturePoint) => {
    const { data, width } = pixelsOf(spec);
    return [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => data[(y + dy) * width + x + dx]! >>> 24 > 0));
  };
  for (const [name, better] of Object.entries(improvedArt)) {
    const kind = name as keyof typeof improvedArt;
    const { file: _old, note: _was, ...old } = buildingArt[kind];
    const { file: _new, note: _is, ...now } = better;
    expect(now, 'canvas, anchor and tags').toEqual(old);
    for (const points of [BOARDS, CHIMNEYS, HOOKS, LANTERNS, PERCHES])
      for (const point of [points[kind] ?? []].flat())
        expect(near(better, point), `${better.file} at ${point.x}, ${point.y}`).toBe(true);
  }
});

/** Landscapes in which the simulation lets no groves grow. */
const WITHOUT_WOOD: readonly Biome[] = [];

test('every landscape with wood has both its groves, and no site has only one of its two looks', () => {
  const names = new Set(Object.keys(sites));
  const groves = BIOME.filter((land) => !WITHOUT_WOOD.includes(land)).map((land) => `grove-${land}-0`);
  const looks = [...groves, ...[...names].filter((name) => /-\d$/.test(name))];
  const lacking = looks.flatMap((name) => [0, 1].map((look) => name.replace(/\d$/, String(look))));
  expect(
    [...new Set(lacking)].filter((name) => !names.has(name)),
    'draw them, or name the landscape in WITHOUT_WOOD',
  ).toEqual([]);
});

test('no file is unknown to the manifest', () => {
  // The plates of the field guide are painted by the game itself, see guide.test.ts.
  const known = new Set([...ALL_SPRITES, ...Object.values(plates)].flatMap(filesOf));
  const files = readdirSync(root, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => `${entry.parentPath}/${entry.name}`.replaceAll('\\', '/').replaceAll('//', '/').slice(root.length));
  expect(files.filter((file) => !known.has(file))).toEqual([]);
});

/** `npm run check` sets it. Elsewhere pictures may still be on their way. */
const strict = process.env.STRICT_ASSETS === '1';

test('all pictures are there', () => {
  const files = missing.map((spec) => spec.file);
  if (files.length > 0) console.log(`${files.length} of ${ALL_SPRITES.length} missing: ${files.join(', ')}`);
  if (strict) expect(files).toEqual([]);
});

/** Tables that are asked by kind, trade and look: every entry is reached. */
const asked = new Set<SpriteSpec>([
  ...[buildingArt, improvedArt, scenes, clothes, woe, iconSheets].flatMap((table) => Object.values<SpriteSpec>(table)),
  ...Object.values(FOE_LOOKS).flatMap(({ art }) => art),
  ...SITE_KIND.flatMap((kind) => BIOME.flatMap((land) => [0, 1].map((look) => pictureOf(kind, land, look)))),
]);
/** Tables that are handed on, so that nobody can say which name they have where they are read. */
const passed: readonly object[] = [beast, red, ...Object.values(LANDS).map(({ art }) => art)];

const code = fileURLToPath(new URL('../../web/src/', import.meta.url));
const text = readdirSync(code, { recursive: true, encoding: 'utf8' })
  .filter((file) => /\.(tsx?|css)$/.test(file) && !/^(generated|assets|i18n)/.test(file))
  .map((file) => readFileSync(code + file, 'utf8'))
  .join('\n');

/** Whether code or a style sheet names the entry `key` of a table that is exported as `name`. */
function isNamed(name: string, table: object, key: string, { file }: SpriteSpec): boolean {
  const aliases = [name, ...[...text.matchAll(new RegExp(`\\b${name} as (\\w+)`, 'g'))].map(([, alias]) => alias)];
  const owner = passed.includes(table) ? '' : `\\b(${aliases.join('|')})`;
  return (
    new RegExp(`${owner}\\.${key}\\b|'${key}'|\\{[\\w, ]*\\b${key}\\b[\\w, ]*\\} = ${owner}`).test(text) ||
    text.includes(`--art-${file.replace('/', '-')}`)
  );
}

test('all pictures are used', () => {
  const tables = Object.entries(manifest).filter(([, table]) => !Array.isArray(table)) as [string, SpriteTable][];
  const used = tables.flatMap(([name, table]) =>
    Object.entries(table).flatMap(([key, spec]) => (spec.file && isNamed(name, table, key, spec) ? [spec] : [])),
  );
  const unused = ALL_SPRITES.filter((spec) => !asked.has(spec) && !used.includes(spec)).map((spec) => spec.file);
  if (unused.length > 0) console.log(`Nobody asks for: ${unused.join(', ')}`);
  if (strict) expect(unused).toEqual([]);
});
