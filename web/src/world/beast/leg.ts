import { Container, type Texture } from 'pixi.js';
import { clamp, lerp, smoothstep } from '../math';
import { Part } from './part';

/** Half the width of a hoof. */
const HOOF = 14;
/** Furthest turn of a lifted lower leg. */
const MAX_TURN = 0.62;

type Joint = readonly [number, number];

/** Two bones. The chain is solved from the sole up, so a standing foot never leaves its spot. */
export class Leg {
  readonly view = new Container();
  readonly #upper: Part;
  readonly #lower: Part;
  readonly #thigh: number;
  readonly #shank: number;
  /** Angle of the upper bone in its picture, measured from straight down. */
  readonly #rest: number;
  #zoom = 1;
  /** Rows from the road up to the hip and to the sole. */
  #hip = 0;
  #sole = 0;

  constructor(
    upper: Texture,
    lower: Texture,
    joints: { hip: Joint; knee: Joint; ankle: Joint; sole: Joint },
    /** 1 if the joint in the middle points forward, -1 if backward. */
    readonly bend: 1 | -1,
  ) {
    const { hip, knee, ankle, sole } = joints;
    this.#upper = new Part(upper, hip);
    this.#lower = new Part(lower, sole);
    this.#thigh = Math.hypot(knee[0] - hip[0], knee[1] - hip[1]);
    this.#rest = Math.atan2(hip[0] - knee[0], knee[1] - hip[1]);
    this.#shank = sole[1] - ankle[1];
    this.view.addChild(this.#lower.view, this.#upper.view);
  }

  zoom(zoom: number): void {
    this.#zoom = zoom;
    this.#upper.zoom(zoom);
    this.#lower.zoom(zoom);
  }

  /**
   * Hip and sole in units from the beast's centre on the ground, y down.
   * The sole may lie between art pixels, it follows the ground on screen pixels.
   */
  pose(hipX: number, hipY: number, soleX: number, soleY: number, lifted: number): void {
    // A turned hoof would dig its edge into the ground, so a lifted one is pulled up a little more.
    const lean = Math.abs(Math.sin(this.#shankAngle(hipX - soleX, hipY - soleY)));
    soleY -= Math.min(8, HOOF * lean) * smoothstep(0, 5, lifted);

    const shankAngle = this.#shankAngle(hipX - soleX, hipY - soleY);
    const kneeX = soleX + Math.sin(shankAngle) * this.#shank;
    const kneeY = soleY - Math.cos(shankAngle) * this.#shank;
    const thighAngle = Math.atan2(kneeX - hipX, kneeY - hipY);

    this.#hip = -hipY;
    this.#sole = -soleY;
    const zoom = this.#zoom;
    const originX = Math.round(soleX * zoom);
    const originY = Math.round(soleY * zoom);
    this.#lower.view.position.set(originX, originY);
    // A standing leg slides its rows and keeps the hoof flat, a lifted or folded one really turns.
    const upright = 1 - smoothstep(0.4, 0.7, Math.abs(shankAngle));
    // A hoof would point at the sky in mid-step, the fur hides that it turns less than the bone.
    const relaxed = clamp(shankAngle * 0.8, -MAX_TURN, MAX_TURN);
    this.#lower.turn(lerp(shankAngle, relaxed, smoothstep(0, 5, lifted)), upright * (1 - smoothstep(0, 3, lifted)));
    this.#upper.view.position.set(originX + Math.round(hipX - soleX) * zoom, originY + Math.round(hipY - soleY) * zoom);
    this.#upper.turn(-thighAngle - this.#rest);
  }

  /** The ice climbs so many rows up from the road. */
  freeze(rows: number, solid: number): void {
    this.#upper.freeze(rows, solid, this.#hip);
    this.#lower.freeze(rows, solid, this.#sole);
  }

  /** Tilt of the lower bone, clockwise from upright, for a hip at (dx, dy) from the sole. */
  #shankAngle(dx: number, dy: number): number {
    const thigh = this.#thigh;
    const shank = this.#shank;
    const length = clamp(Math.hypot(dx, dy), Math.abs(thigh - shank) + 4, thigh + shank - 0.1);
    const opening = (shank ** 2 + length ** 2 - thigh ** 2) / (2 * shank * length);
    return Math.atan2(dx, -dy) + this.bend * Math.acos(clamp(opening, -1, 1));
  }
}
