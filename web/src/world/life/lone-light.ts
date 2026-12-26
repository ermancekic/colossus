import { Container, Sprite, Texture } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { BIOME, LONE_LIGHT, type LoneLight as Kind } from '../../generated/types';
import { lerp, smoothstep, TAU } from '../math';
import type { Moment, Scene } from '../scene';
import { Glow } from '../war/glow';
import { clipOf, frameAt, type Clip } from './clips';
import { approach, scatter } from './rows';
import { pictureOf } from './sites';

/** Units before us at which it is plain what it is, LIGHT_TELLS in the simulation, and before that it slowly shows. */
const TELLS = 450;
const SHOWS = 90;
/** As long as it is further away than the picture reaches, it stands here before the edge, and that much further it is no more than a spark. */
const EDGE = 16;
const FAR = 700;
/** Above the road, close by and far away. */
const HEIGHTS = [16, 34] as const;
const COLOR = 0xffc97a;
const TIP = 0xfff8e1;
const GOES_OUT_MS = 1600;

/** The tree full of fireflies: how many, in which part of the crown, and how long one wave of light takes to run through it. */
const SWARM = { count: 22, width: 0.42, from: 0.3, to: 0.92, wave: 2600 } as const;
const GREEN = 0xdcf07a;

/**
 * A single light on the road ahead at night. From afar it is always the same small
 * light. Close by it is the fire of a camp, a tree full of fireflies, or it goes out
 * and there was nothing.
 */
export class LoneLight {
  readonly #scene: Scene;
  readonly #glow: Glow;
  readonly #spark = new Container({ visible: false });
  readonly #tree = new Sprite({ visible: false });
  readonly #flies: readonly Sprite[];
  readonly #clip: Clip;
  #kind: Kind | null = null;
  /** World position. */
  #x = 0;
  /** How much of the spark is there, 0..1. */
  #shown = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#clip = clipOf(scene.textures, fx.firefly, 'fly');
    this.#glow = new Glow(scene, scene.layers.shine);
    const [root, tip] = [COLOR, TIP].map(
      (tint, i) => new Sprite({ texture: Texture.WHITE, tint, anchor: { x: 0.5, y: i } }),
    );
    root!.setSize(1, 1);
    tip!.setSize(1, 2);
    this.#spark.addChild(root!, tip!);
    scene.layers.behind.addChildAt(this.#tree, 0);
    this.#flies = Array.from(
      { length: SWARM.count },
      () => new Sprite({ texture: this.#clip.frames[0]!, anchor: 0.5 }),
    );
    scene.layers.shine.addChild(this.#spark, ...this.#flies);
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    const light = current[Head.Light]!;
    if (light > 0) {
      if (this.#kind === null) this.#find(LONE_LIGHT[light - 1]!, BIOME[current[Head.Biome]!]!);
      this.#x = current[Head.LightX]! / 1000;
    }
    const x = this.#x - moment.beastX;
    // Whatever stands there stays until we have passed it.
    if (light === 0 && (this.#kind !== 'fireflies' || x < this.#scene.left - this.#tree.width)) this.#kind = null;
    const known = this.#kind === null || (this.#kind !== 'nothing' && x < TELLS);
    this.#shown = approach(this.#shown, known ? 0 : 1, step / GOES_OUT_MS);
    this.#gleam(x, moment.clock);
    this.#swarm(x, moment);
    this.#glow.settle();
  }

  destroy(): void {
    this.#glow.destroy();
    this.#tree.destroy();
    this.#spark.destroy({ children: true });
    for (const fly of this.#flies) fly.destroy();
  }

  #find(kind: Kind, land: (typeof BIOME)[number]): void {
    this.#kind = kind;
    const { textures } = this.#scene;
    this.#tree.texture = textures.tag(pictureOf('grove', land, 1), 'full')[0]!;
    this.#tree.anchor.set(0.5, 1);
  }

  /** The small light that nobody can tell anything of. */
  #gleam(x: number, clock: number): void {
    const { hours, right, zoom, calm } = this.#scene;
    const strength = this.#shown * hours.dark;
    this.#spark.visible = strength > 0.02;
    if (!this.#spark.visible) return;
    const far = smoothstep(right, right + FAR, x);
    // It never stands quite still, as if somebody carried it.
    const wavers = calm ? 0 : Math.sin(clock * 0.0011) * 3 + Math.sin(clock * 0.0027) * 1.5;
    const at = Math.min(x, right - EDGE) + wavers * (1 - far);
    const y = -lerp(...HEIGHTS, far) - (1 - this.#shown) * 9;
    this.#spark.position.set(Math.round(at * zoom) / zoom, Math.round(y * zoom) / zoom);
    const flicker = calm ? 1 : 0.86 + 0.09 * Math.sin(clock * 0.011) + 0.05 * Math.sin(clock * 0.0047);
    this.#spark.alpha = strength;
    this.#glow.shine(at, y, lerp(24, 11, far), COLOR, strength * flicker * lerp(1, 0.7, far));
  }

  /** The tree, and one wave of light after the other through its crown. */
  #swarm(x: number, { clock, beastX }: Moment): void {
    const { hours, right, zoom, groundX } = this.#scene;
    const { texture } = this.#tree;
    this.#tree.visible = this.#kind === 'fireflies' && x < right + texture.width;
    this.#tree.x = groundX(beastX + x);
    const near = this.#tree.visible ? hours.night * (1 - smoothstep(TELLS, TELLS + SHOWS, x)) : 0;
    this.#flies.forEach((fly, i) => {
      const [angle, away, own] = [TAU * scatter(i, 3), Math.sqrt(scatter(i, 4)), scatter(i, 5)];
      const time = clock * 0.001 + 100 * own;
      const across = Math.cos(angle) * away * SWARM.width * texture.width + 3 * Math.sin(time * 1.3);
      const high = lerp(SWARM.from, SWARM.to, 0.5 + 0.5 * Math.sin(angle) * away) * texture.height;
      const wave = Math.sin((clock / SWARM.wave) * TAU + across * 0.05 + own);
      const light = near * Math.max(0, 0.35 + 0.65 * wave);
      fly.visible = light > 0.04;
      if (!fly.visible) return;
      const y = -high + 2 * Math.sin(time * 1.9);
      fly.position.set(Math.round((x + across) * zoom) / zoom, Math.round(y * zoom) / zoom);
      fly.alpha = light;
      fly.texture = frameAt(this.#clip, clock + 1000 * own);
      this.#glow.shine(fly.x, y, 8, GREEN, 0.8 * light);
    });
    // One light for all of them, or they would take it from the lamps of the town.
    if (near > 0) this.#scene.lamps.shine(x, -0.6 * texture.height, 0.8 * texture.height, GREEN, 0.6 * near);
  }
}
