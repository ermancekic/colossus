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
  highland,
  meadow,
  red,
  scenes,
  sites,
  type SpriteSpec,
  woe,
} from '../../web/src/assets/manifest';
import { FOE_KIND } from '../../web/src/generated/types';
import { ATLAS_WIDTH } from '../../web/src/world/atlas';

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

function pngSize(path: string): { w: number; h: number } {
  const head = readFileSync(root + path).subarray(0, 24);
  expect(head.toString('latin1', 0, 8), `${path} is a PNG`).toBe('\x89PNG\r\n\x1a\n');
  return { w: head.readUInt32BE(16), h: head.readUInt32BE(20) };
}

function checkSheet({ file, w, h, tags = {} }: SpriteSpec): void {
  const { frames, meta } = JSON.parse(readFileSync(`${root}${file}.sheet.json`, 'utf8')) as Sheet;
  const picture = pngSize(`${file}.sheet.png`);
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

const missing = ALL_SPRITES.filter((spec) => !filesOf(spec).some((file) => existsSync(root + file)));
const drawn = ALL_SPRITES.filter((spec) => !missing.includes(spec));

describe('art matches the manifest', () => {
  test.for(drawn.map((spec) => [spec.file, spec] as const))('%s', ([, spec]) => {
    for (const file of filesOf(spec)) expect(existsSync(root + file), file).toBe(true);
    if (spec.tags) checkSheet(spec);
    else expect(pngSize(`${spec.file}.png`)).toEqual({ w: spec.w, h: spec.h });
  });
});

test('no file is unknown to the manifest', () => {
  const known = new Set(ALL_SPRITES.flatMap(filesOf));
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
  ...[buildingArt, scenes, clothes, woe].flatMap((table) => Object.values(table)),
  ...FOE_KIND.map((kind) => (foes as Partial<Record<string, SpriteSpec>>)[kind]!),
  ...Object.entries(sites).flatMap(([name, spec]) => (/-\d$/.test(name) ? [spec] : [])),
]);
/** Tables that are handed on, so that nobody can say which name they have where they are read. */
const passed: readonly object[] = [beast, red, meadow, highland];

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
