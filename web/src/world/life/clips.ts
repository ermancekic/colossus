import type { Texture } from 'pixi.js';
import { sheetOf, type IconName, type SpriteSpec } from '../../assets/manifest';
import type { TextureStore } from '../scene';

/** One animation, ready to be asked for the frame of any moment. */
export interface Clip {
  readonly frames: readonly Texture[];
  /** End of each frame on the clip's own clock, in milliseconds. */
  readonly ends: readonly number[];
  readonly length: number;
}

export function clipOf(textures: TextureStore, spec: SpriteSpec, tag: string): Clip {
  let length = 0;
  const ends = textures.times(spec, tag).map((time) => (length += time));
  return { frames: textures.tag(spec, tag), ends, length };
}

/** The same icon that the interface shows. */
export const iconOf = (textures: TextureStore, name: IconName): Texture => textures.tag(sheetOf(name), name)[0]!;

/** Which frame of a looping clip is shown at `time`, which must not be negative. */
export function indexAt({ ends, length }: Clip, time: number): number {
  const now = time % length;
  let i = 0;
  while (i < ends.length - 1 && ends[i]! <= now) i++;
  return i;
}

export const frameAt = (clip: Clip, time: number): Texture => clip.frames[indexAt(clip, time)]!;
