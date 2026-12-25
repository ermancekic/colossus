/**
 * How one landscape gives way to the next at the horizon. The ground changes
 * at an exact spot, but the far planes hardly move while the beast walks by.
 * So a bank of cloud is blown across the picture against the walk: before it
 * lies the old landscape, behind it the new one.
 */
import { Container, Sprite } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import { approach, clamp } from '../math';
import type { TextureStore } from '../scene';

const FAR_OUT = 1e6;
/** The bank moves this much faster than the ground. */
const WIND = 1.3;
/** Fastest move when the way is chosen late, in units per second. */
const RUSH = 170;
/** Half the width of the bank. */
const REACH = 350;
/** It stands behind the trees and follows the camera like them. */
const PARALLAX = 0.24;
const SINK = 0.6;

/**
 * The clouds that make up the bank, back to front: middle in units from the
 * edge between the landscapes and height of the foot above the walking line.
 * The heads of the large ones lie one above the other right at the edge, so
 * that it stays hidden up to the highest peaks.
 */
const CLOUDS = [
  { kind: 'tower-0', x: -58, foot: 182 },
  { kind: 'tower-1', x: 96, foot: 168 },
  { kind: 'tower-1', x: -170, foot: 122 },
  { kind: 'tower-1', x: 176, foot: 74 },
  { kind: 'tower-1', x: -40, foot: 118 },
  { kind: 'tower-0', x: -56, foot: 44 },
  { kind: 'tower-1', x: -214, foot: 34 },
  { kind: 'tower-1', x: 214, foot: 26 },
  { kind: 'tower-1', x: 40, foot: 22 },
] as const;

export class Passage {
  readonly view = new Container();
  /** Which landscapes lie left and right of the edge, as positions in the list of backdrops. */
  left = -1;
  right = -1;
  /** Where the new landscape begins on the screen, in units from the beast's resting place. */
  edge = Infinity;
  /** The same edge without the camera, and how far out it has to be to be out of sight. */
  #at = 0;
  #out = 0;

  constructor(textures: TextureStore) {
    for (const { kind, x, foot } of CLOUDS) {
      this.view.addChild(new Sprite(textures.one(landExtras[kind]))).position.set(x, -foot);
    }
    this.view.visible = false;
  }

  get passing(): boolean {
    return this.left !== this.right;
  }

  /** Where the part of the picture begins and ends that belongs to a landscape, in the same units. */
  from(land: number): number {
    return this.passing && land === this.right ? this.edge : -FAR_OUT;
  }
  to(land: number): number {
    return this.passing && land === this.left ? this.edge : FAR_OUT;
  }

  /** 0 before and 1 after the change. */
  get progress(): number {
    return this.passing ? clamp(0.5 - this.#at / (2 * this.#out), 0, 1) : 0;
  }

  /** Whether the bank for a seam `ahead` units before the beast has left the screen. */
  over(ahead: number): boolean {
    return ahead * WIND <= -this.#out;
  }

  reset(): void {
    this.left = this.right = -1;
  }

  fit({ width, zoom }: Camera): void {
    this.#out = width / zoom + REACH;
    this.view.scale.set(zoom);
  }

  /**
   * The land asks for `next` behind a seam that is `ahead` units before the
   * beast, and for `here` in front of it.
   */
  update(here: number, next: number, ahead: number, ms: number, camera: Camera): void {
    const out = this.#out;
    const goal = ahead * WIND;
    // Far away from the seam only one side counts.
    const wantLeft = goal <= -out ? next : here;
    const wantRight = goal >= out ? here : next;
    if (this.left < 0) {
      this.left = wantLeft;
      this.right = wantRight;
      this.#at = goal;
    }
    if (!this.passing) {
      this.#at = out;
      if (this.left !== wantLeft) this.right = wantLeft;
      else if (wantRight !== wantLeft) this.right = wantRight;
    }
    if (this.passing) {
      // When the plan has changed on the way, it blows through and starts again.
      const planned = this.left === wantLeft && this.right === wantRight;
      this.#at = approach(this.#at, planned ? clamp(goal, -out, out) : -out, (RUSH * ms) / 1000);
      if (this.#at <= -out) this.left = this.right;
    }
    this.edge = this.passing ? this.#at - camera.x * PARALLAX : Infinity;
    this.#draw(camera);
  }

  /** The light on the clouds, 0xrrggbb. */
  tint(color: number): void {
    this.view.tint = color;
  }

  #draw(camera: Camera): void {
    const x = camera.homeX + Math.round(this.edge * camera.zoom);
    const reach = REACH * camera.zoom;
    this.view.visible = this.passing && x > -reach && x < camera.width + reach;
    if (this.view.visible) this.view.position.set(x, camera.homeY + camera.sink(SINK, PARALLAX));
  }
}
