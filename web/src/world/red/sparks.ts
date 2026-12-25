import type { Particle, Texture } from 'pixi.js';
import { red } from '../../assets/manifest';
import { between } from '../life/rows';
import type { Scene } from '../scene';
import { Specks, type Speck } from './specks';

interface Spark extends Speck {
  /** Units from the beast's centre. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  sway: number;
}

/** Glowing ash that a fire throws up. */
export class Sparks {
  readonly #scene: Scene;
  readonly #kinds: readonly Texture[];
  readonly #sparks: Specks<Spark>;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#kinds = scene.textures.tag(red.ember, 'kind');
    const make = (quad: Particle): Spark => {
      quad.anchorX = quad.anchorY = 0.5;
      return { quad, age: 0, life: 0, x: 0, y: 0, vx: 0, vy: 0, sway: 0 };
    };
    this.#sparks = new Specks(scene.layers.air, 90, this.#kinds[0]!, make);
  }

  /** `width`: units over which they start, `speed`: units per second upwards. */
  throw(x: number, y: number, width: number, speed: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const spark = this.#sparks.take();
      const part = between(-0.5, 0.5);
      spark.life = between(700, 1900);
      spark.x = x + part * width;
      spark.y = y;
      spark.vx = part * speed * 0.7;
      spark.vy = -speed * between(0.4, 1.1);
      spark.sway = between(0, 6);
      spark.quad.texture = this.#kinds[Math.floor(Math.random() * this.#kinds.length)]!;
    }
  }

  update(step: number): void {
    this.#sparks.update(step, this.#rise);
  }

  destroy(): void {
    this.#sparks.destroy();
  }

  readonly #rise = (spark: Spark, step: number): void => {
    const { zoom } = this.#scene;
    const seconds = step / 1000;
    const keep = Math.max(0, 1 - 1.5 * seconds);
    spark.vx *= keep;
    spark.vy = spark.vy * keep - 12 * seconds;
    spark.x += (spark.vx + 16 * Math.sin(spark.age * 0.006 + spark.sway)) * seconds;
    spark.y += spark.vy * seconds;
    spark.quad.x = Math.round(spark.x * zoom) / zoom;
    spark.quad.y = Math.round(spark.y * zoom) / zoom;
    const left = 1 - spark.age / spark.life;
    spark.quad.alpha = Math.min(1, left * 2.5) * (0.75 + 0.25 * Math.sin(spark.age * 0.03 + spark.sway));
  };
}
