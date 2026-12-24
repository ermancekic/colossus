/**
 * The walk: which foot stands where, when it lifts and where it lands. Feet
 * stand on world positions, so they never slide. A slow four-beat walk, each
 * hind foot followed by the fore foot of the same side.
 */
import { clamp, lerp, smoothstep, TAU } from '../math';

export interface Foot {
  /** Hip or shoulder, in units from the beast's centre. */
  readonly hip: number;
  readonly fore: boolean;
  readonly near: boolean;
  /** Part of a stride by which this foot is behind the near hind foot. */
  readonly delay: number;
  /** World position of the sole and its height above the ground. */
  x: number;
  lift: number;
  /** Progress of the step in the air, negative while the foot stands. */
  swing: number;
  /** World position where it left the ground. */
  from: number;
  /** True only in the picture in which it came down. */
  landed: boolean;
  /** Has carried weight in this stride, so the next step may begin. */
  carried: boolean;
}

const STANCE_SLOW = 0.75;
const STANCE_FAST = 0.63;
const FAST = 32;
/** A foot this far beyond its planned reach lifts at once. */
const OVERREACH = 8;
/** Below this speed steps are finished by time instead of distance. */
const CRAWL = 8;
const CRAWL_STEP_MS = 800;
/** Ankles bend back a little at rest, so the feet stand slightly behind the joints. */
const NEUTRAL = -2;

export class Gait {
  readonly feet: readonly Foot[];
  /** Strides since the start, whole numbers when the near hind foot lands. */
  phase = 0;
  /** How strongly the walk shows in the body, 0 standing to 1 in a hurry. */
  vigor = 0;
  #beastX: number;

  constructor(hips: { hindNear: number; foreNear: number; hindFar: number; foreFar: number }, beastX: number) {
    const foot = (hip: number, fore: boolean, near: boolean, delay: number): Foot => ({
      hip,
      fore,
      near,
      delay,
      x: 0,
      lift: 0,
      swing: -1,
      from: 0,
      landed: false,
      carried: true,
    });
    this.feet = [
      foot(hips.hindNear, false, true, 0),
      foot(hips.foreNear, true, true, 0.25),
      foot(hips.hindFar, false, false, 0.5),
      foot(hips.foreFar, true, false, 0.75),
    ];
    this.#beastX = beastX;
    const stride = strideLength(0);
    for (const foot of this.feet) {
      const stood = Math.min(part(this.phase - foot.delay), STANCE_SLOW);
      foot.x = beastX + foot.hip + NEUTRAL + (STANCE_SLOW / 2 - stood) * stride;
    }
  }

  /** `ms` of game time in which the beast has come to `beastX`. */
  update(beastX: number, speed: number, ms: number): void {
    const stride = strideLength(speed);
    const stance = stanceShare(speed);
    // A new session or a load can jump; the feet jump along.
    let walked = beastX - this.#beastX;
    if (Math.abs(walked) > stride) {
      for (const foot of this.feet) {
        foot.x += walked;
        foot.from += walked;
      }
      walked = 0;
    }
    this.#beastX = beastX;
    this.phase += walked / stride;
    const goal = speed < 1 ? 0 : 0.35 + 0.65 * clamp(speed / FAST, 0, 1);
    this.vigor += (goal - this.vigor) * (1 - 2 ** (-ms / 260));

    let aloft = 0;
    for (const foot of this.feet) if (foot.swing >= 0) aloft++;
    for (const foot of this.feet) {
      foot.landed = false;
      const hip = beastX + foot.hip + NEUTRAL;
      const now = part(this.phase - foot.delay);
      if (now < stance) foot.carried = true;
      if (foot.swing < 0) {
        const due = foot.carried && now >= stance;
        const strained = hip - foot.x > (stance / 2) * stride + OVERREACH;
        // Two feet must always carry the weight, also in the irregular steps of a start.
        if ((!due && !strained) || aloft >= 2) continue;
        aloft++;
        foot.carried = false;
        foot.swing = 0;
        foot.from = foot.x;
      }
      const byDistance = walked / stride / (1 - stance);
      const byTime = speed < CRAWL ? ms / CRAWL_STEP_MS : 0;
      foot.swing += Math.max(byDistance, byTime);
      const s = Math.min(foot.swing, 1);

      // Where the plan wants the foot at the moment it lands. Steps that
      // started out of turn come down shorter and are in turn again.
      const left = (1 - s) * (1 - stance);
      const stood = part(now + left + 0.5) - 0.5;
      const reach = clamp(stance / 2 - Math.max(0, stood), -stance / 4, stance / 2) * stride;
      const target = hip + left * stride * clamp(speed / CRAWL, 0, 1) + reach;
      foot.x = lerp(foot.from, target, smoothstep(0.06, 0.94, s));
      foot.lift = liftAt(s) * (7 + 0.14 * speed);
      if (s >= 1) {
        foot.swing = -1;
        foot.lift = 0;
        foot.landed = true;
      }
    }
  }
}

/** Units per stride: longer steps when it hurries, not only faster ones. */
export const strideLength = (speed: number): number => 48 + 1.25 * clamp(speed, 0, FAST);

/** Part of a stride each foot stands on the ground. */
export const stanceShare = (speed: number): number => lerp(STANCE_SLOW, STANCE_FAST, clamp(speed / FAST, 0, 1));

const part = (value: number): number => value - Math.floor(value);

/** The hoof is pulled up quickly, carried slowly and put down hard. */
function liftAt(s: number): number {
  if (s < 0.45) return Math.sin(((s / 0.45) * TAU) / 4);
  return 1 - ((s - 0.45) / 0.55) ** 2.6;
}
