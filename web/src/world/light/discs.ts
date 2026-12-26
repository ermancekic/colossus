import { CanvasSource, Rectangle, Texture } from 'pixi.js';

/** Radii there are discs of. Drawn as large as they are shown, they need no smoothing. */
const RADII = [8, 12, 18, 26, 36, 48, 62, 80, 104, 136, 176, 226, 290] as const;
/** In the middle hardly anything is left of the night, and how fast it comes back further out. */
const MIDDLE = 0.96;
const FADES = 1.6;

/** White discs that fade to nothing, all in one picture. Gives the one whose radius is nearest. */
export function discs(): (radius: number) => Texture {
  const canvas = document.createElement('canvas');
  canvas.width = 2 * RADII.reduce((sum, radius) => sum + radius, 0);
  canvas.height = 2 * RADII.at(-1)!;
  const context = canvas.getContext('2d')!;
  const source = new CanvasSource({ resource: canvas, scaleMode: 'nearest' });
  let left = 0;
  const textures = RADII.map((radius) => {
    const size = 2 * radius;
    const image = context.createImageData(size, size);
    for (let i = 0; i < size * size; i++) {
      const [x, y] = [(i % size) + 0.5 - radius, Math.floor(i / size) + 0.5 - radius];
      const near = Math.max(0, 1 - Math.hypot(x, y) / radius);
      image.data.set([255, 255, 255, 255 * MIDDLE * near ** FADES], i * 4);
    }
    context.putImageData(image, left, 0);
    const texture = new Texture({ source, frame: new Rectangle(left, 0, size, size) });
    left += size;
    return { radius, texture };
  });
  return (wanted) =>
    textures.reduce((best, disc) => (Math.abs(disc.radius - wanted) < Math.abs(best.radius - wanted) ? disc : best))
      .texture;
}
