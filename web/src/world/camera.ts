/** Where the beast stands on the screen and how large an art pixel is. */

/** Height of the walking line above the bottom edge, in units. */
const FOOTROOM = 28;
/** The beast's centre as a part of the screen width: more room ahead than behind. */
const CENTER = 0.4;
/** What must be visible at zoom step 0: a two-storey town from tail to muzzle. */
const MIN_WIDTH = 560;
const MIN_HEIGHT = 300;

/** Whole screen pixels per art pixel for a canvas of this size in device pixels. */
export function fitZoom(width: number, height: number, step: number): number {
  return Math.max(1, Math.max(1, Math.floor(Math.min(width / MIN_WIDTH, height / MIN_HEIGHT))) + step);
}

/**
 * Units from the beast's centre to a world position, on whole screen pixels.
 * Both ends are rounded on their own, exactly like the ground layer, so that
 * things on the ground never tremble against it.
 */
export const onGround = (worldX: number, beastX: number, zoom: number): number =>
  (Math.round(worldX * zoom) - Math.round(beastX * zoom)) / zoom;

export class Camera {
  /** Canvas size in device pixels. */
  width = 1;
  height = 1;
  zoom = 1;
  /** The beast's centre and the walking line in device pixels. */
  centerX = 0;
  groundY = 0;
  /** Edges of the screen in units from the beast's centre and the walking line. */
  left = 0;
  right = 0;
  top = 0;

  fit(width: number, height: number, step: number): void {
    this.width = width;
    this.height = height;
    this.zoom = fitZoom(width, height, step);
    this.centerX = Math.round(width * CENTER);
    this.groundY = height - FOOTROOM * this.zoom;
    this.left = -this.centerX / this.zoom;
    this.right = (width - this.centerX) / this.zoom;
    this.top = -this.groundY / this.zoom;
  }
}
