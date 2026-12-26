import { Container, Sprite } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { LANDSCAPES } from '../land/lands';
import type { Moment, Scene } from '../scene';
import { Glow } from '../war/glow';
import { clipOf, frameAt, type Clip } from './clips';
import { between, scatter } from './rows';

const MOST = Math.max(...LANDSCAPES.map(({ fireflies }) => fireflies));
const GREEN = 0xd6ee6a;
/** Milliseconds from one flash to the next, and the part of them in which it glows. */
const FLASHES = { every: 2900, lasts: 0.45 } as const;

interface Fly {
  readonly sprite: Sprite;
  /** World position around which it dances, and its height above the walking line. */
  x: number;
  readonly height: number;
  readonly phase: number;
}

/** Small lights that come and go in the grass on a mild night. */
export class Fireflies {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #glow: Glow;
  readonly #clip: Clip;
  readonly #flies: readonly Fly[];

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#clip = clipOf(scene.textures, fx.firefly, 'fly');
    this.#glow = new Glow(scene, scene.layers.shine);
    scene.layers.shine.addChild(this.#box);
    this.#flies = Array.from({ length: MOST }, (_, i) => {
      const sprite = this.#box.addChild(new Sprite({ texture: this.#clip.frames[0]!, anchor: 0.5, visible: false }));
      // Most of them stay close to the grass.
      return { sprite, x: -Infinity, height: 5 + 62 * scatter(i, 1) ** 2, phase: 1000 * scatter(i, 2) };
    });
  }

  update(moment: Moment): void {
    const { current } = moment.frame;
    const { hours, chill, tide, weather } = this.#scene;
    // They are as shy of blood and cold as the butterflies.
    const mild = current[Head.Cold]! < 100 && chill < 0.4 && tide.crimson < 0.5;
    const wanted = mild ? LANDSCAPES[current[Head.Biome]!]!.fireflies : 0;
    // In the rain they sit under their leaves.
    const night = hours.night * (weather.look.wet ? 1 - weather.at(0) : 1);
    this.#flies.forEach((fly, i) => this.#dance(fly, moment, night, i < wanted));
    this.#glow.settle();
  }

  destroy(): void {
    this.#glow.destroy();
    this.#box.destroy({ children: true });
  }

  /** `welcome`: whether a new one may come. Whoever is here already stays until we have passed. */
  #dance(fly: Fly, { beastX, clock }: Moment, night: number, welcome: boolean): void {
    const { left, right, zoom } = this.#scene;
    const { sprite, height, phase } = fly;
    if (night === 0) fly.x = -Infinity;
    if (fly.x < beastX + left - 20 && welcome && night > 0) {
      fly.x = beastX + (fly.x === -Infinity ? between(left, right) : between(right, right + 200));
    }
    const time = clock * 0.001 + phase;
    const flash = ((clock + 7 * phase) % FLASHES.every) / (FLASHES.every * FLASHES.lasts);
    const light = flash < 1 ? Math.sin(Math.PI * flash) * night : 0;
    sprite.visible = light > 0.05 && fly.x > beastX + left - 20;
    if (!sprite.visible) return;
    const x = fly.x - beastX + 13 * Math.sin(time * 0.6) + 5 * Math.sin(time * 1.7);
    const y = -height - 6 * Math.sin(time * 0.8 + phase) - 3 * Math.sin(time * 2.1);
    sprite.position.set(Math.round(x * zoom) / zoom, Math.round(y * zoom) / zoom);
    sprite.alpha = light;
    sprite.texture = frameAt(this.#clip, clock + phase);
    this.#glow.shine(sprite.x, sprite.y, 9, GREEN, light);
  }
}
