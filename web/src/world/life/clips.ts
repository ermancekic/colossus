import type { Texture } from 'pixi.js';
import type { SpriteSpec } from '../../assets/manifest';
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

/** Frame of a looping clip at `time`, which must not be negative. */
export function frameAt(clip: Clip, time: number): Texture {
  const now = time % clip.length;
  let i = 0;
  while (i < clip.ends.length - 1 && clip.ends[i]! <= now) i++;
  return clip.frames[i]!;
}
