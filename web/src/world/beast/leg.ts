import type { Container, Texture } from 'pixi.js';
import { clamp, smoothstep } from '../math';
import { Part } from './part';

type Joint = readonly [number, number];

/** Two bones. The chain is solved from the sole up, so a standing foot never leaves its spot. */
export class Leg {
  readonly #upper: Part;
  readonly #lower: Part;
  readonly #thigh: number;
  readonly #shank: number;
  /** Angle of the upper bone in its picture, measured from straight down. */
  readonly #rest: number;
  #zoom = 1;

  constructor(
    upper: Texture,
    lower: Texture,
    joints: { hip: Joint; knee: Joint; ankle: Joint; sole: Joint },
    /** 1 if the joint in the middle points forward, -1 if backward. */
    readonly bend: 1 | -1,
    layer: Container,
    tint: number,
  ) {
    const { hip, knee, ankle, sole } = joints;
    this.#upper = new Part(upper, hip);
    this.#lower = new Part(lower, sole);
    this.#thigh = Math.hypot(knee[0] - hip[0], knee[1] - hip[1]);
    this.#rest = Math.atan2(hip[0] - knee[0], knee[1] - hip[1]);
    this.#shank = sole[1] - ankle[1];
    for (const part of [this.#lower, this.#upper]) {
      part.view.tint = tint;
      layer.addChild(part.view);
    }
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
    const dx = hipX - soleX;
    const dy = hipY - soleY;
    const length = clamp(Math.hypot(dx, dy), Math.abs(this.#thigh - this.#shank) + 4, this.#thigh + this.#shank - 0.1);
    const along = Math.atan2(dx, -dy);
    const cos = (this.#shank ** 2 + length ** 2 - this.#thigh ** 2) / (2 * this.#shank * length);
    const shankAngle = along + this.bend * Math.acos(clamp(cos, -1, 1));
    const kneeX = soleX + Math.sin(shankAngle) * this.#shank;
    const kneeY = soleY - Math.cos(shankAngle) * this.#shank;
    const thighAngle = Math.atan2(kneeX - hipX, kneeY - hipY);

    const zoom = this.#zoom;
    const originX = Math.round(soleX * zoom);
    const originY = Math.round(soleY * zoom);
    this.#lower.view.position.set(originX, originY);
    // A standing leg slides its rows and keeps the hoof flat, a lifted or folded one really turns.
    const upright = 1 - smoothstep(0.4, 0.7, Math.abs(shankAngle));
    this.#lower.turn(shankAngle, upright * (1 - smoothstep(0, 3, lifted)));
    this.#upper.view.position.set(
      originX + Math.round(hipX - soleX) * zoom,
      originY + Math.round(hipY - soleY) * zoom,
    );
    this.#upper.turn(-thighAngle - this.#rest);
  }
}
