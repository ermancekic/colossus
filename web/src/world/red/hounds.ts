import { Container, Sprite } from 'pixi.js';
import { red } from '../../assets/manifest';
import { Head, HOUNDSLOT_STRIDE, HoundSlot } from '../../generated/layout';
import { HOUND_STATE, type HoundState } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Effects } from '../life/effects';
import { findRow, mix, scatter } from '../life/rows';
import type { Moment, Scene } from '../scene';
import type { Blood } from './blood';

const TICK_MS = 100;
/** Units run while one frame of the gallop is shown. */
const STRIDE = 7.5;
/** Every second hound runs on the far side of the legs, a little darker. */
const FAR_TINT = 0xb9b4c9;
/** What is left of a crushed one lies there for so long. */
const LIES_MS = 60_000;
const FADE_MS = 6000;

interface Hound {
  readonly id: number;
  readonly sprite: Sprite;
  readonly lane: number;
  x: number;
  way: number;
  state: HoundState;
  seen: number;
}

/** The pack: gallops up from behind, leaps, bites, falls back, and dies under the hooves. */
export class Hounds {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #blood: Blood;
  readonly #near = new Container();
  readonly #far = new Container();
  readonly #clips: Record<HoundState, Clip>;
  readonly #hounds = new Map<number, Hound>();
  #pass = 0;

  constructor(scene: Scene, effects: Effects, blood: Blood) {
    this.#scene = scene;
    this.#effects = effects;
    this.#blood = blood;
    scene.layers.behind.addChild(this.#far);
    scene.layers.front.addChild(this.#near);
    this.#clips = Object.fromEntries(
      HOUND_STATE.map((state) => [state, clipOf(scene.textures, red.hound, state)]),
    ) as Record<HoundState, Clip>;
  }

  update(moment: Moment): void {
    const { current } = moment.frame;
    const count = current[Head.HoundsLen]!;
    this.#pass++;
    for (let i = 0; i < count; i++) this.#show(moment, i);
    if (this.#hounds.size === count) return;
    for (const hound of this.#hounds.values()) {
      if (hound.seen === this.#pass) continue;
      this.#hounds.delete(hound.id);
      hound.sprite.destroy();
    }
  }

  destroy(): void {
    this.#near.destroy({ children: true });
    this.#far.destroy({ children: true });
  }

  #show({ frame, clock, beastX }: Moment, index: number): void {
    const { current, previous, alpha } = frame;
    const row = current[Head.HoundsAt]! + index * HOUNDSLOT_STRIDE;
    const id = current[row + HoundSlot.Id]!;
    const hound = this.#hounds.get(id) ?? this.#add(id);
    hound.seen = this.#pass;

    const before = findRow(previous, previous[Head.HoundsAt]!, previous[Head.HoundsLen]!, HOUNDSLOT_STRIDE, id, index);
    const to = current[row + HoundSlot.X]!;
    const x = (before < 0 ? to : mix(previous[before + HoundSlot.X]!, to, alpha)) / 1000;
    if (Number.isFinite(hound.x)) hound.way += Math.abs(x - hound.x);
    hound.x = x;

    const state = HOUND_STATE[current[row + HoundSlot.State]!]!;
    const age = (current[row + HoundSlot.Age]! + alpha) * TICK_MS;
    this.#turn(hound, state, x - beastX);
    const { sprite } = hound;
    const clip = this.#clips[state];
    if (state === 'run' || state === 'flee') {
      sprite.texture = clip.frames[Math.floor(hound.way / STRIDE + id * 2.3) % clip.frames.length]!;
    } else if (state === 'bite') {
      sprite.texture = frameAt(clip, clock + id * 90);
    } else {
      sprite.texture = frameAt(clip, Math.min(age, clip.length - 1));
    }
    sprite.scale.x = current[row + HoundSlot.Dir]! < 0 ? -1 : 1;
    sprite.alpha = state === 'crushed' ? Math.min(1, Math.max(0, (LIES_MS - age) / FADE_MS)) : 1;
    // In the middle of the leap it is off the ground.
    const lift = state === 'leap' ? 7 * Math.sin(Math.min(1, age / clip.length) * Math.PI) : 0;
    sprite.position.set(this.#scene.groundX(x), Math.round(hound.lane - lift));
  }

  #turn(hound: Hound, state: HoundState, x: number): void {
    if (state === hound.state) return;
    hound.state = state;
    if (state === 'leap') this.#effects.crumbs('stone', x, hound.lane, 0, 4);
    if (state !== 'crushed') return;
    this.#blood.splash(x, hound.lane, 1);
    this.#blood.smear(x, hound.lane);
  }

  #add(id: number): Hound {
    const far = id % 2 === 0;
    const sprite = (far ? this.#far : this.#near).addChild(new Sprite(this.#clips.run.frames[0]));
    sprite.anchor.set(0.5, 1);
    if (far) sprite.tint = FAR_TINT;
    const lane = far ? -2 : 3 + Math.round(scatter(id) * 4);
    const hound: Hound = { id, sprite, lane, x: NaN, way: 0, state: 'run', seen: 0 };
    this.#hounds.set(id, hound);
    return hound;
  }
}
