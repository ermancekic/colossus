import { Container, Sprite } from 'pixi.js';
import { red } from '../../assets/manifest';
import { BODYSLOT_STRIDE, BodySlot, FOESLOT_STRIDE, FoeSlot, Head } from '../../generated/layout';
import { FOE_ACT, FOE_KIND } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import type { Effects } from '../life/effects';
import { lerp } from '../math';
import { findRow, scatter } from '../life/rows';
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

/** Before the flames on the road it leaps back once, with its face still to the fire. */
const SHY = { ms: 380, back: 16, high: 9 } as const;

const HOUND = FOE_KIND.indexOf('hound');
const STATES = ['run', 'leap', 'bite', 'flee', 'crushed'] as const;
type HoundState = (typeof STATES)[number];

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
      STATES.map((state) => [state, clipOf(scene.textures, red.hound, state)]),
    ) as Record<HoundState, Clip>;
  }

  update(moment: Moment): void {
    const { current, previous, alpha } = moment.frame;
    let count = 0;
    this.#pass++;
    // The living are among the foes, the crushed among the bodies.
    const foes = current[Head.FoesAt]!;
    for (let i = 0; i < current[Head.FoesLen]!; i++) {
      const row = foes + i * FOESLOT_STRIDE;
      if (current[row + FoeSlot.Kind] !== HOUND) continue;
      const id = current[row]!;
      const before = findRow(previous, previous[Head.FoesAt]!, previous[Head.FoesLen]!, FOESLOT_STRIDE, id, i);
      const to = current[row + FoeSlot.X]!;
      const x = before < 0 ? to : lerp(previous[before + FoeSlot.X]!, to, alpha);
      const state = FOE_ACT[current[row + FoeSlot.Act]!] as HoundState;
      this.#show(moment, id, x / 1000, state, current[row + FoeSlot.Age]!, current[row + FoeSlot.Dir]!);
      count++;
    }
    const bodies = current[Head.BodiesAt]!;
    for (let i = 0; i < current[Head.BodiesLen]!; i++) {
      const row = bodies + i * BODYSLOT_STRIDE;
      if (current[row + BodySlot.Foe] !== HOUND + 1) continue;
      const x = current[row + BodySlot.X]! / 1000;
      this.#show(moment, current[row]!, x, 'crushed', current[row + BodySlot.Age]!, current[row + BodySlot.Dir]!);
      count++;
    }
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

  /** `x` in units, `ticks` since the state began. */
  #show({ frame, clock, beastX }: Moment, id: number, x: number, state: HoundState, ticks: number, dir: number): void {
    const hound = this.#hounds.get(id) ?? this.#add(id);
    hound.seen = this.#pass;
    if (Number.isFinite(hound.x)) hound.way += Math.abs(x - hound.x);
    hound.x = x;

    const age = (ticks + frame.alpha) * TICK_MS;
    this.#turn(hound, state, x - beastX);
    const { sprite } = hound;
    sprite.alpha = 1 - this.#scene.freezing.taken(x - beastX);
    const clip = this.#clips[state];
    if (state === 'flee' && age < SHY.ms && frame.current[Head.RoadFire]! > 0) {
      const part = age / SHY.ms;
      sprite.texture = this.#clips.leap.frames[0]!;
      sprite.scale.x = -dir;
      // It is further away already than it seems, so that it runs on without a jump.
      const back = SHY.back * dir * part * (1 - part);
      sprite.position.set(this.#scene.groundX(x + back), Math.round(hound.lane - 4 * SHY.high * part * (1 - part)));
      return;
    }
    if (state === 'run' || state === 'flee') {
      sprite.texture = clip.frames[Math.floor(hound.way / STRIDE + id * 2.3) % clip.frames.length]!;
    } else if (state === 'bite') {
      sprite.texture = frameAt(clip, clock + id * 90);
    } else {
      sprite.texture = frameAt(clip, Math.min(age, clip.length - 1));
    }
    sprite.scale.x = dir < 0 ? -1 : 1;
    sprite.alpha = state === 'crushed' ? Math.min(1, Math.max(0, (LIES_MS - age) / FADE_MS)) : 1;
    // In the middle of the leap it is off the ground.
    const lift = state === 'leap' ? 7 * Math.sin(Math.min(1, age / clip.length) * Math.PI) : 0;
    sprite.position.set(this.#scene.groundX(x), Math.round(hound.lane - lift));
  }

  #turn(hound: Hound, state: HoundState, x: number): void {
    if (state === hound.state) return;
    hound.state = state;
    if (state === 'leap' || state === 'flee') this.#effects.crumbs('stone', x, hound.lane, 0, 4);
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
