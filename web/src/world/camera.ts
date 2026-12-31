/**
 * Where the camera is, how large an art pixel is and where each plane of the
 * landscape lies in the picture.
 *
 * Every plane follows the camera by its own share: 0 stands still like the
 * sky, 1 moves like the ground, more is nearer than the ground. Shares are
 * given apart for both directions, because what lies far away must not sink
 * below the hills in front of it when the camera rises.
 */
import type { ZoomStep } from '../game/view-state';
import { clamp } from './math';

/** Height of the walking line above the bottom edge, in units, and at least this far above the bar of the interface. */
const FOOTROOM = 56;
/** So much of the road before the walking line has to be seen: the nearest lane, where hounds and raiders run. */
const LANES = 12;
/**
 * From far away one looks into the earth below the road: this share of all the height beyond so many units goes to it,
 * so many at most, and never what the roofs need below the belt, which hides so much more than the bar.
 */
const EARTH = { from: 540, share: 0.55, most: 100, belt: 2.4 } as const;
/** Units from the walking line up to its chin and to the roofs on the highest deck, while it stands and while it lies. */
const CHIN = [72, 12] as const;
const ROOFS = [292, 252] as const;
/** The beast's centre as a part of the screen width: more room ahead than behind. */
const CENTER = 0.4;
/** On small screens it moves over, so that the corner of the interface does not hide half of the town. */
const TAIL_ROOM = 310;
const HEAD_ROOM = 290;
/** At most this much is visible in height at zoom step 0. */
const TALLEST = 600;
/** The beast from tail to muzzle must fit in. */
const MIN_WIDTH = 560;
/** Stepping out further than this would only show empty sky. */
const TALLEST_OUT = 760;
/** And closer than this the town lies behind the belt, or above the upper edge. */
const LEAST_IN = 340;
/** On a screen no taller than this the interface needs so much of the height that one pixel per art pixel has to do. */
const SMALL = 800;

/** So much of the height is seen at least when a face fills the picture, and how far down in it that face is. */
const LEAST_NEAR = 250;
const FACE_AT = { x: 0.5, y: 0.46 } as const;

/** Whole screen pixels per art pixel for a canvas of this size in device pixels. `near`: twice as close, for a face. */
export function fitZoom(width: number, height: number, step: ZoomStep, near = false): number {
  const fits = height < SMALL ? 1 : Math.max(1, Math.min(Math.ceil(height / TALLEST), Math.floor(width / MIN_WIDTH)));
  const zoom = step + fits;
  return near ? Math.max(zoom, Math.min(2 * zoom, Math.floor(height / LEAST_NEAR))) : zoom;
}

/** The steps a canvas of this size has room for, from far to near. */
export function zoomSteps(width: number, height: number): readonly ZoomStep[] {
  const far = fitZoom(width, height, -1);
  const steps: ZoomStep[] = [0];
  if (far >= 1 && height / far <= TALLEST_OUT) steps.unshift(-1);
  if (height / fitZoom(width, height, 1) >= LEAST_IN) steps.push(1);
  return steps;
}

/**
 * Units from the beast's centre to a world position, on whole screen pixels.
 * Both ends are rounded on their own, exactly like the ground layer, so that
 * things on the ground never tremble against it.
 */
export const onGround = (worldX: number, beastX: number, zoom: number): number =>
  (Math.round(worldX * zoom) - Math.round(beastX * zoom)) / zoom;

/** Units of the camera's way up for which what lies before the road sinks faster than the road. */
const HURRIES = 30;

/** A jolt swings this fast and is gone after a few of these times. */
const JOLT_SWING_MS = 16;
const JOLT_HALF_LIFE_MS = 75;
/** It reaches the horizon this much later than the ground under the beast. */
const JOLT_TRAVEL_MS = 190;
/** Units the ground jumps at full strength. */
const JOLT_HEIGHT = 3.2;

export class Camera {
  /** Canvas size in device pixels. */
  width = 1;
  height = 1;
  /** Screen pixels per art pixel: a whole number, except on the way from one to the next. */
  zoom = 1;
  /** The beast's centre and the walking line in device pixels while the camera is at rest. */
  homeX = 0;
  homeY = 0;
  /** Edges of the screen in units from the beast's centre while the camera is at rest. */
  readonly home = { left: 0, right: 0 };
  /** Where the camera is, in units from there: ahead of the beast and up. */
  x = 0;
  y = 0;
  /** The beast's centre and the walking line in device pixels right now. */
  centerX = 0;
  groundY = 0;
  /** Edges of the screen in units from the beast's centre. */
  left = 0;
  right = 0;
  #strength = 0;
  /** Milliseconds since the last jolt. */
  #age = 0;

  /** `bar`: device pixels at the lower edge that the interface hides. */
  fit(width: number, height: number, zoom: number, bar = 0): void {
    this.width = width;
    this.height = height;
    this.zoom = zoom;
    this.homeX = Math.round(Math.max(width * CENTER, Math.min(TAIL_ROOM * zoom, width - HEAD_ROOM * zoom)));
    const foot = Math.max(FOOTROOM * zoom, Math.ceil(bar) + LANES * zoom);
    const spare = height - foot - ROOFS[0] * zoom - EARTH.belt * bar;
    const earth = Math.min(EARTH.most * zoom, EARTH.share * (height - EARTH.from * zoom), spare);
    this.homeY = Math.round(height - foot - Math.max(0, earth));
    this.home.left = -this.homeX / zoom;
    this.home.right = (width - this.homeX) / zoom;
    this.move(this.x, this.y, 0);
  }

  move(x: number, y: number, ms: number): void {
    const { zoom } = this;
    this.x = x;
    this.y = y;
    this.#age += ms;
    this.centerX = this.homeX - this.slide(1);
    this.groundY = this.homeY + this.sink(1, 1);
    this.left = -this.centerX / zoom;
    this.right = (this.width - this.centerX) / zoom;
  }

  /**
   * Units the picture has to rise so that the beast looks over whatever hides so many
   * device pixels at the lower edge, as far as the sky above the town allows.
   */
  over(hidden: number, lies: boolean): number {
    const { zoom, height, homeY } = this;
    const pose = lies ? 1 : 0;
    return Math.max(0, Math.min(homeY / zoom - ROOFS[pose], (hidden - height + homeY) / zoom - CHIN[pose]));
  }

  /** Where the camera has to be to have this point before it, in units ahead of the beast's centre and above the road. */
  towards({ x, y }: { x: number; y: number }): [x: number, y: number] {
    const { zoom, width, height, homeX, homeY } = this;
    return [x - (FACE_AT.x * width - homeX) / zoom, y - (homeY - FACE_AT.y * height) / zoom];
  }

  /** Screen pixels a plane has moved to the left because the camera looks ahead. */
  slide(share: number): number {
    return Math.round(this.x * share * this.zoom);
  }

  /**
   * Screen pixels a plane lies lower because the camera is up, and because the
   * ground shakes. `share` counts for the height, `near` for the shaking. What
   * lies before the road hurries ahead of it only for a few units, and rises
   * together with it, or a gap would open between them.
   */
  sink(share: number, near: number): number {
    const height = share > 1 ? this.y + (share - 1) * clamp(this.y, 0, HURRIES) : this.y * share;
    return Math.round((height + this.#shaken(near)) * this.zoom);
  }

  /** Shakes the picture from now on, strength 0..1. */
  jolt(strength: number): void {
    if (strength < this.#strength * 0.5 ** (this.#age / JOLT_HALF_LIFE_MS)) return;
    this.#strength = strength;
    this.#age = 0;
  }

  #shaken(near: number): number {
    const age = this.#age - JOLT_TRAVEL_MS * (1 - Math.min(1, near));
    if (age <= 0 || age > 12 * JOLT_HALF_LIFE_MS) return 0;
    const height = JOLT_HEIGHT * this.#strength * clamp(near, 0.12, 1.8);
    return height * Math.sin(age / JOLT_SWING_MS) * 0.5 ** (age / JOLT_HALF_LIFE_MS);
  }
}
