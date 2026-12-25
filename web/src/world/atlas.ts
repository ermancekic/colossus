export interface Size {
  readonly w: number;
  readonly h: number;
}

/** As wide as every graphics card can do. Sheets lie in it as they are, so none may be wider. */
export const ATLAS_WIDTH = 8192;
/** Free pixels around each picture, so that turned sprites never catch a neighbour's edge. */
const GAP = 1;

/** Places pictures on shelves, tallest first. Returns their top left corners and the height used. */
export function pack(sizes: readonly Size[], width: number): { spots: { x: number; y: number }[]; height: number } {
  const spots = sizes.map(() => ({ x: 0, y: 0 }));
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b]!.h - sizes[a]!.h || a - b);
  let x = 0;
  let y = 0;
  let shelf = 0;
  for (const i of order) {
    const { w, h } = sizes[i]!;
    if (w > width) throw new Error(`picture is wider than the atlas: ${w}`);
    if (x + w > width) {
      x = 0;
      y += shelf + GAP;
      shelf = 0;
    }
    spots[i] = { x, y };
    x += w + GAP;
    shelf = Math.max(shelf, h);
  }
  return { spots, height: y + shelf };
}
