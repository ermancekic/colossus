/**
 * Loads every picture of the manifest and packs them into one texture, so
 * that a full town is drawn with a handful of draw calls. A picture that is
 * missing or does not match its entry is replaced by a plain box of the right
 * size: the game stays playable while the art is being drawn.
 */
import { Rectangle, Texture } from 'pixi.js';
import type { SpriteSpec } from '../assets/manifest';
import { ATLAS_WIDTH, pack } from './atlas';
import { sourceOf } from './bitmap';
import type { TextureStore } from './scene';

/** Frame time of stand-ins. */
const DEFAULT_MS = 150;
/** So long after it has failed a file is asked for once more. */
const AGAIN_MS = 1_000;

/** The part of the Aseprite format that is read here. */
interface Sheet {
  frames: { frame: { x: number; y: number; w: number; h: number }; duration: number }[];
  meta: { frameTags: { name: string; from: number; to: number }[] };
}

interface Picture {
  spec: SpriteSpec;
  image: ImageBitmap | null;
  sheet: Sheet | null;
}

interface Frames {
  textures: Texture[];
  times: number[];
}

export async function loadTextures(
  specs: readonly SpriteSpec[],
  onProgress?: (part: number) => void,
): Promise<TextureStore> {
  const missing: string[] = [];
  let done = 0;
  const pictures = await Promise.all(
    specs.map(async (spec): Promise<Picture> => {
      let picture: Picture;
      try {
        picture = await loadPicture(spec);
      } catch {
        missing.push(spec.file);
        picture = { spec, image: null, sheet: null };
      }
      onProgress?.(++done / specs.length);
      return picture;
    }),
  );
  if (missing.length) console.info(`Stand-ins for ${missing.length} pictures: ${missing.sort().join(', ')}`);
  return new Store(pictures);
}

export async function loadPicture(spec: SpriteSpec): Promise<Picture> {
  const base = `${import.meta.env.BASE_URL}assets/${spec.file}`;
  if (!spec.tags) {
    const image = await fetchImage(`${base}.png`);
    if (image.width !== spec.w || image.height !== spec.h) throw new Error('wrong size');
    return { spec, image, sheet: null };
  }
  const [image, sheet] = await Promise.all([fetchImage(`${base}.sheet.png`), fetchSheet(`${base}.sheet.json`)]);
  checkSheet(spec, sheet);
  return { spec, image, sheet };
}

const fetchImage = async (url: string): Promise<ImageBitmap> => createImageBitmap(await (await get(url)).blob());

const fetchSheet = async (url: string): Promise<Sheet> => (await get(url)).json();

/** What is not there stays a stand-in. If the line or the server has only stumbled, it is asked once more. */
async function get(url: string): Promise<Response> {
  let response = await fetch(url).catch(() => null);
  if (!response || response.status >= 500) {
    await new Promise((done) => setTimeout(done, AGAIN_MS));
    response = await fetch(url);
  }
  if (!response.ok) throw new Error(url);
  return response;
}

function checkSheet(spec: SpriteSpec, sheet: Sheet): void {
  for (const [name, count] of Object.entries(spec.tags!)) {
    const tag = sheet.meta.frameTags.find((t) => t.name === name);
    if (!tag || tag.to - tag.from + 1 !== count) throw new Error(`tag ${name}`);
  }
  if (sheet.frames.some(({ frame }) => frame.w !== spec.w || frame.h !== spec.h)) throw new Error('wrong frame size');
}

class Store implements TextureStore {
  readonly #entries = new Map<SpriteSpec, { first: Texture; tags: Map<string, Frames> }>();
  readonly #drawn: ReadonlySet<SpriteSpec>;

  constructor(pictures: readonly Picture[]) {
    this.#drawn = new Set(pictures.filter(({ image }) => image).map(({ spec }) => spec));
    const sizes = pictures.map(({ spec, image }) => ({ w: image?.width ?? spec.w, h: image?.height ?? spec.h }));
    const { spots, height } = pack(sizes, ATLAS_WIDTH);
    const canvas = document.createElement('canvas');
    canvas.width = ATLAS_WIDTH;
    canvas.height = height;
    const context = canvas.getContext('2d', { willReadFrequently: true })!;
    pictures.forEach(({ spec, image }, i) => {
      const { x, y } = spots[i]!;
      if (image) context.drawImage(image, x, y);
      else drawStandIn(context, spec, x, y);
      image?.close();
    });
    const source = sourceOf(context.getImageData(0, 0, ATLAS_WIDTH, height));
    source.autoGarbageCollect = false;

    pictures.forEach(({ spec, sheet }, i) => {
      const { x, y } = spots[i]!;
      const cut = (dx: number, dy: number) =>
        new Texture({
          source,
          frame: new Rectangle(x + dx, y + dy, spec.w, spec.h),
          defaultAnchor: { x: spec.at[0] / spec.w, y: spec.at[1] / spec.h },
        });
      const tags = new Map<string, Frames>();
      if (sheet) {
        const all = sheet.frames.map(({ frame }) => cut(frame.x, frame.y));
        for (const { name, from, to } of sheet.meta.frameTags) {
          const times = sheet.frames.slice(from, to + 1).map((frame) => frame.duration);
          const textures = all.slice(from, to + 1);
          // For whoever looks for something in the picture, a test for example.
          for (const texture of textures) texture.label = name;
          tags.set(name, { textures, times });
        }
        this.#entries.set(spec, { first: all[0]!, tags });
      } else {
        const first = cut(0, 0);
        for (const [name, count] of Object.entries(spec.tags ?? {})) {
          tags.set(name, { textures: Array(count).fill(first), times: Array(count).fill(DEFAULT_MS) });
        }
        this.#entries.set(spec, { first, tags });
      }
    });
  }

  has = (spec: SpriteSpec): boolean => this.#drawn.has(spec);
  one = (spec: SpriteSpec): Texture => this.#entry(spec).first;
  tag = (spec: SpriteSpec, tag: string): readonly Texture[] => this.#frames(spec, tag).textures;
  times = (spec: SpriteSpec, tag: string): readonly number[] => this.#frames(spec, tag).times;

  #entry(spec: SpriteSpec) {
    const entry = this.#entries.get(spec);
    if (!entry) throw new Error(`${spec.file} is not in the manifest`);
    return entry;
  }

  #frames(spec: SpriteSpec, tag: string): Frames {
    const frames = this.#entry(spec).tags.get(tag);
    if (!frames) throw new Error(`${spec.file} has no tag ${tag}`);
    return frames;
  }
}

export function drawStandIn(context: CanvasRenderingContext2D, spec: SpriteSpec, x: number, y: number): void {
  context.fillStyle = spec.fill;
  context.fillRect(x, y, spec.w, spec.h);
  context.strokeStyle = 'rgb(0 0 0 / 0.35)';
  context.lineWidth = 1;
  context.strokeRect(x + 0.5, y + 0.5, spec.w - 1, spec.h - 1);
}
