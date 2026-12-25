/**
 * Leans the camera towards danger: back to what comes from behind, ahead to
 * what waits before the head, so that it is seen as soon as it is here. As it
 * comes closer, the camera goes home with it. It also looks back at the road
 * when we have set it on fire.
 */
import { FOESLOT_STRIDE, FoeSlot, Head, ROAD_FIRE_LASTS } from '../generated/layout';
import { FOE_ACT, FOE_KIND, PLACE, type FoeKind, type Hud } from '../generated/types';
import { Spring } from './beast/spring';
import type { Moment } from './scene';
import { clamp } from './math';

/** Somebody on the road or in the air who means harm. */
export interface Threat {
  readonly kind: FoeKind;
  /** Units from the beast's centre. */
  readonly x: number;
}

/** Edges of the picture while the camera is at home, in units from the beast's centre. */
interface Edges {
  readonly left: number;
  readonly right: number;
}

/** The camera leans by this much at most, and never so far that the town leaves the picture. */
const MOST = 210;
const TOWN = { tail: -168, neck: 186 } as const;
/** Room to the edge of the picture around the one who is farthest away. */
const ROOM: Partial<Record<FoeKind, number>> = { wyrm: 84, cart: 58, troll: 48 };
const USUAL_ROOM = 34;
/** Announced ones are looked for this many ticks before they come into sight. The wyrm always comes up here. */
const SOON = 25;
const WYRM_POST = 395;
/** The wall of the frost is shown so far within the picture, as soon as this little is missing for that. */
const FROST_ROOM = 104;
const FROST_NEAR = 176;
/** What needs attention is brought this much nearer to the middle, by so many units at most. */
const ATTENDS = 0.7;
const ATTENTION = 130;
/** With less motion the camera jumps in steps of this many units, and rests at least this long between two. */
const STEP = 70;
const REST_MS = 900;

/** The road on fire: units from the beast's centre, and ticks since it was lit. */
export interface Blaze {
  readonly x: number;
  readonly ticks: number;
}

/** What there is to look at. */
interface Seen {
  readonly threats: readonly Threat[];
  /** Units from the beast's centre to the front of the frost. */
  readonly frost: number;
  readonly fire: Blaze | null;
}

/** Room to the left of the fire, and with the wall of the frost in the picture, if that is no further behind it. */
const FIRE_ROOM = 165;
const FROST_BEHIND_FIRE = 230;
/** So many ticks nothing else matters, and after these the camera goes home. Then the fire is far behind us anyway. */
const FIRE_FIRST = 45;
const FIRE_LONG = 105;
/** The flames leap up a second after the word, the camera has to be there by then. */
const QUICKLY = 0.4;

export function fireOf({ frame: { current }, beastX }: Moment): Blaze | null {
  const left = current[Head.RoadFire]!;
  return left > 0 ? { x: current[Head.RoadFireX]! / 1000 - beastX, ticks: ROAD_FIRE_LASTS - left } : null;
}

/** Units the camera goes back so that the whole fire is in the picture, and what comes behind it. */
export function leanToFire(x: number, frost: number, { left, right }: Edges): number {
  const wall = frost < x && frost > x - FROST_BEHIND_FIRE ? frost - FROST_ROOM : Infinity;
  const missing = Math.min(x - FIRE_ROOM, wall) - left;
  return Math.max(missing, -MOST, Math.min(0, TOWN.neck - right));
}

export function threatsOf({ frame: { current }, beastX }: Moment, out: Threat[]): readonly Threat[] {
  out.length = 0;
  const start = current[Head.FoesAt]!;
  for (let i = 0; i < current[Head.FoesLen]!; i++) {
    const row = start + i * FOESLOT_STRIDE;
    const place = PLACE[current[row + FoeSlot.Place]!]!;
    // A cart that rolls off and a troll we have left behind do not look any different from before.
    if (current[row + FoeSlot.Hostile] === 0 || current[row + FoeSlot.Act] === FALLS) continue;
    if (place !== 'ground' && place !== 'air') continue;
    const kind = FOE_KIND[current[row + FoeSlot.Kind]!]!;
    const x = current[row + FoeSlot.X]! / 1000 - beastX;
    // While it digs beneath the feet, the picture already waits for it where it will come up.
    out.push({ kind, x: kind === 'wyrm' ? Math.max(x, WYRM_POST) : x });
  }
  return out;
}

const FALLS = FOE_ACT.indexOf('fall');

/** Units the camera has to go ahead, or back if negative, so that all of them can be seen. */
export function leanTo(threats: readonly Threat[], { left, right }: Edges): number {
  let [back, ahead] = [0, 0];
  let [nearestBack, nearestAhead] = [Infinity, Infinity];
  let wyrm = false;
  for (const { kind, x } of threats) {
    const room = ROOM[kind] ?? USUAL_ROOM;
    const missing = x < 0 ? x - room - left : x + room - right;
    if (x < 0 && missing < 0) {
      back = Math.min(back, missing);
      nearestBack = Math.min(nearestBack, -x);
    } else if (x > 0 && missing > 0) {
      ahead = Math.max(ahead, missing);
      nearestAhead = Math.min(nearestAhead, x);
      wyrm ||= kind === 'wyrm';
    }
  }
  back = Math.max(back, -MOST, Math.min(0, TOWN.neck - right));
  ahead = Math.min(ahead, MOST, Math.max(0, TOWN.tail - left));
  return wyrm || nearestAhead < nearestBack ? ahead : back;
}

export class Watch {
  /** Units the camera leans ahead, back if negative. */
  x = 0;
  /** Something else to look at while there is no danger, units from the beast's centre. */
  attention: number | null = null;
  readonly #lean = new Spring(0, 0.22, 1);
  readonly #soon: Threat[] = [];
  #rested = 0;

  reset(): void {
    this.x = this.#lean.value = this.#lean.velocity = 0;
  }

  /** `free`: the player does not look around right now. `calm`: less motion. */
  update(ms: number, seen: Seen, hud: Hud, edges: Edges, free: boolean, calm: boolean): void {
    const goal = free ? this.#goal(seen, hud, edges) : 0;
    this.attention = null;
    if (!calm) {
      this.x = this.#lean.follow(goal, ms, seen.fire && seen.fire.ticks < FIRE_FIRST ? QUICKLY : undefined);
      return;
    }
    this.#rested += ms;
    const step = Math.sign(goal) * Math.ceil(Math.abs(goal) / STEP - 0.15) * STEP;
    if (step === this.x || this.#rested < REST_MS) return;
    this.#rested = 0;
    this.x = this.#lean.value = step;
    this.#lean.velocity = 0;
  }

  #goal({ threats, frost, fire }: Seen, { war: { coming } }: Hud, edges: Edges): number {
    if (fire && fire.ticks < FIRE_FIRST) return leanToFire(fire.x, frost, edges);
    if (threats.length > 0) {
      const lean = leanTo(threats, edges);
      if (lean !== 0) return lean;
    } else if (coming && coming.ticks < SOON) {
      const soon = this.#soon;
      soon.length = 0;
      for (const { kind } of coming.foes) {
        soon.push({ kind, x: kind === 'wyrm' ? WYRM_POST : coming.ahead ? edges.right + MOST : edges.left - MOST });
      }
      return leanTo(soon, edges);
    }
    if (fire && fire.ticks < FIRE_LONG) return leanToFire(fire.x, frost, edges);
    if (this.attention !== null) {
      const away = this.attention - (edges.left + edges.right) / 2;
      return clamp(ATTENDS * away, -ATTENTION, ATTENTION);
    }
    const missing = frost - FROST_ROOM - edges.left;
    return missing < 0 && missing > -FROST_NEAR ? clamp(missing, -MOST, 0) : 0;
  }
}
