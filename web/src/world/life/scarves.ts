/**
 * Linen over the hair of our people, against the sun of the Dune Sea. Nobody has to
 * be drawn anew for it: whatever is hair in their pictures becomes cloth.
 */
import type { SpriteSpec } from '../../assets/manifest';
import type { TextureStore } from '../scene';
import { packed, repainted } from './coats';
import { clipOf, type Clip } from './clips';

/** Hair by look, first what most of it is made of and then the light on it. */
const HAIR: readonly (readonly number[])[] = [
  [0x6e3334, 0x9a4b36],
  [0xc46d3c, 0xe39a54],
  [0x3b2b36, 0x343a50, 0x545f78],
];
const LINEN = 0xf0deb4;
const LIT = 0xfff8e1;
/** Rows from the crown down to the neck. Further down the same colors are belts and boots. */
const HEAD = 6;

/** Every animation of an outfit that somebody of this look wears, with a cloth over the head. */
export function scarved(textures: TextureStore, outfit: SpriteSpec, look: number): Record<string, Clip> {
  const [main, ...lights] = HAIR[look]!.map(packed) as [number, ...number[]];
  const [linen, lit] = [packed(LINEN), packed(LIT)];
  const sheet = repainted(textures, outfit, (picture, width) => {
    const crown = Math.floor(picture.indexOf(main) / width);
    const neck = (crown + HEAD) * width;
    return picture.map((color, i) => {
      if (crown < 0 || i >= neck) return color;
      return color === main ? linen : lights.includes(color) && touches(picture, i, width, main) ? lit : color;
    });
  });
  const clips = [...sheet].map(([tag, frames]) => [tag, { ...clipOf(textures, outfit, tag), frames }] as const);
  return Object.fromEntries(clips);
}

/** Whether hair is right beside it: skin in the shade has the color of light on red hair. */
const touches = (picture: Uint32Array, i: number, width: number, hair: number): boolean =>
  [i - 1, i + 1, i - width, i + width].some((at) => picture[at] === hair);
