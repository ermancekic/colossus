/**
 * The houses of the Fallen City in other paint. There are only a few pictures of
 * them, so each comes in several coats: whatever is of copper or painted wood
 * takes on another faded color of the same palette.
 */
import { CanvasSource, Rectangle, Texture } from 'pixi.js';
import type { SpriteSpec } from '../../assets/manifest';
import type { TextureStore } from '../scene';
import { pixels } from './silhouette';

/** From one color to another, both as 0xrrggbb. */
type Paint = Readonly<Record<number, number>>;

/** The first one is as they are drawn, in verdigris. */
export const COATS: readonly Paint[] = [
  {},
  // Olive, as old as the ivy.
  { 0x2c605f: 0x4c6049, 0x4c9588: 0x6f7f56, 0x8bc7ae: 0xa0a46a, 0xa3bfb0: 0xa0a46a },
  // What is left of a blue.
  { 0x2c605f: 0x51474f, 0x4c9588: 0x7f98ae, 0x8bc7ae: 0xa5b4ba, 0xa3bfb0: 0xa5b4ba },
];

/**
 * Whoever sits at the windows, one shade darker than drawn: they are inside, and
 * must not be taken for those who are out on the road.
 */
export const INDOORS: Paint = { 0xfdf2d6: 0xe0cbb9, 0xe0cbb9: 0xc0b0b0, 0xc0b0b0: 0xa797a6, 0xa797a6: 0x8e7171 };

/** 0xrrggbb as it lies in a picture, 0xaabbggrr. */
export const packed = (color: number): number =>
  (0xff000000 | ((color & 0xff) << 16) | (color & 0xff00) | (color >> 16)) >>> 0;
const packedAll = (paint: Paint) =>
  new Map(Object.entries(paint).map(([from, to]) => [packed(Number(from)), packed(to)] as const));

export class Coats {
  readonly #textures: TextureStore;
  readonly #painted = new Map<string, ReadonlyMap<string, readonly Texture[]>>();

  constructor(textures: TextureStore) {
    this.#textures = textures;
  }

  /** The pictures of a house in one of its coats, by tag. The first tag shows it with everything shut. */
  of(house: SpriteSpec, coat: number): ReadonlyMap<string, readonly Texture[]> {
    const key = `${house.file} ${coat}`;
    let painted = this.#painted.get(key);
    if (!painted) {
      painted = this.#paint(house, COATS[coat]!);
      this.#painted.set(key, painted);
    }
    return painted;
  }

  destroy(): void {
    for (const tags of this.#painted.values()) [...tags.values()][0]![0]!.source.destroy();
  }

  #paint(house: SpriteSpec, coat: Paint): ReadonlyMap<string, readonly Texture[]> {
    const shut = pixels(this.#textures.tag(house, Object.keys(house.tags!)[0]!)[0]!);
    const [outside, indoors] = [packedAll(coat), packedAll(INDOORS)];
    return repainted(this.#textures, house, (picture) =>
      picture.map((color, i) => {
        // What is not there while everything is shut has come to the window.
        const inside = color === shut[i] ? undefined : indoors.get(color);
        return inside ?? outside.get(color) ?? color;
      }),
    );
  }
}

/** All pictures of a sheet by tag, each changed by `paint`: rows of 0xaabbggrr. They share one source, to be destroyed with them. */
export function repainted(
  textures: TextureStore,
  sheet: SpriteSpec,
  paint: (picture: Uint32Array, width: number) => Uint32Array,
): ReadonlyMap<string, readonly Texture[]> {
  const { w, h, at } = sheet;
  const tags = Object.keys(sheet.tags!).map((tag) => [tag, textures.tag(sheet, tag)] as const);
  const canvas = document.createElement('canvas');
  canvas.width = w * tags.reduce((count, [, frames]) => count + frames.length, 0);
  canvas.height = h;
  const context = canvas.getContext('2d')!;
  const source = new CanvasSource({ resource: canvas, scaleMode: 'nearest' });
  let left = 0;
  const painted = tags.map(([tag, frames]) => {
    const next = frames.map((frame) => {
      const image = context.createImageData(w, h);
      new Uint32Array(image.data.buffer).set(paint(pixels(frame), w));
      context.putImageData(image, left, 0);
      const texture = new Texture({
        source,
        frame: new Rectangle(left, 0, w, h),
        defaultAnchor: { x: at[0] / w, y: at[1] / h },
      });
      left += w;
      return texture;
    });
    return [tag, next] as const;
  });
  return new Map(painted);
}
