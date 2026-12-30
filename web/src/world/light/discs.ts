import { Rectangle, Texture } from 'pixi.js';
import { sourceOf } from '../bitmap';

/** Radii there are discs of. Drawn as large as they are shown, they need no smoothing. */
const RADII = [8, 12, 18, 26, 36, 48, 62, 80, 104, 136, 176, 226, 290] as const;
/** In the middle hardly anything is left of the night, and how fast it comes back further out. */
const MIDDLE = 0.96;
const FADES = 2;

/** White discs that fade to nothing, all in one picture. Gives the one whose radius is nearest. */
export function discs(): (radius: number) => Texture {
  const image = new ImageData(2 * RADII.reduce((sum, radius) => sum + radius, 0), 2 * RADII.at(-1)!);
  const source = sourceOf(image);
  let left = 0;
  const textures = RADII.map((radius) => {
    const size = 2 * radius;
    for (let i = 0; i < size * size; i++) {
      const [x, y] = [i % size, Math.floor(i / size)];
      const near = Math.max(0, 1 - Math.hypot(x + 0.5 - radius, y + 0.5 - radius) / radius);
      image.data.set([255, 255, 255, 255 * MIDDLE * near ** FADES], 4 * (y * image.width + left + x));
    }
    const texture = new Texture({ source, frame: new Rectangle(left, 0, size, size) });
    left += size;
    return { radius, texture };
  });
  return (wanted) =>
    textures.reduce((best, disc) => (Math.abs(disc.radius - wanted) < Math.abs(best.radius - wanted) ? disc : best))
      .texture;
}
