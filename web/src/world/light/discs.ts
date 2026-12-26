import { CanvasSource, Rectangle, Texture } from 'pixi.js';

/** Radii there are discs of. Drawn as large as they are shown, their edges lie on whole pixels. */
const RADII = [8, 12, 18, 26, 36, 48, 62, 80, 104, 136, 176, 226, 290] as const;
/** Strength of each ring, from the outside in. */
const RINGS = [0.03, 0.07, 0.12, 0.19, 0.28, 0.4, 0.54, 0.68, 0.81, 0.92] as const;

/**
 * White discs that fade in few steps, with a checkerboard between one step and
 * the next, all in one picture. Gives the one whose radius is nearest.
 */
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
      const [x, y] = [i % size, Math.floor(i / size)];
      const near = (1 - Math.hypot(x + 0.5 - radius, y + 0.5 - radius) / radius) * RINGS.length;
      const ring = Math.floor(near + ((x + y) % 2 ? 0.25 : -0.25));
      if (ring >= 0) image.data.set([255, 255, 255, 255 * RINGS[Math.min(ring, RINGS.length - 1)]!], i * 4);
    }
    context.putImageData(image, left, 0);
    const texture = new Texture({ source, frame: new Rectangle(left, 0, size, size) });
    left += size;
    return { radius, texture };
  });
  return (radius) =>
    textures.reduce((best, disc) => (Math.abs(disc.radius - radius) < Math.abs(best.radius - radius) ? disc : best))
      .texture;
}
