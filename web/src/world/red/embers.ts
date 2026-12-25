import { Particle, ParticleContainer } from 'pixi.js';
import { red } from '../../assets/manifest';
import type { Camera } from '../camera';
import { hash } from '../math';
import type { TextureStore } from '../scene';

const COUNT = 90;

/** Glowing ash that rises everywhere once the beast is red. Every flake follows a fixed path, like the snow. */
export class Embers {
  readonly view: ParticleContainer;
  readonly #flakes: readonly Particle[];
  #time = 0;

  constructor(textures: TextureStore) {
    const kinds = textures.tag(red.ember, 'kind');
    this.#flakes = Array.from({ length: COUNT }, (_, seed) => {
      return new Particle({ texture: kinds[Math.floor(hash(seed, 21) * kinds.length)]!, anchorX: 0.5, anchorY: 0.5 });
    });
    this.view = new ParticleContainer({ particles: [...this.#flakes], dynamicProperties: { color: true } });
    // Their pictures never change, so they are handed over only this once.
    this.view.update();
  }

  /** `amount` 0..1. */
  update(amount: number, beastX: number, ms: number, camera: Camera): void {
    this.view.visible = amount > 0.01;
    if (!this.view.visible) return;
    this.#time += ms / 1000;
    const { zoom } = camera;
    this.view.scale.set(zoom);
    const width = camera.width / zoom + 20;
    const height = camera.height / zoom + 20;
    this.#flakes.forEach((flake, seed) => {
      const near = 0.35 + 0.9 * hash(seed, 22);
      const time = this.#time * (0.8 + 0.4 * hash(seed, 23));
      const sway = 9 * Math.sin(time * 0.9 + seed) + 4 * Math.sin(time * 2.3 + seed * 1.7);
      const x = hash(seed, 24) * width - time * 6 * near - (beastX + camera.x) * near + sway;
      const y = hash(seed, 25) * height - time * (9 + 17 * near) + camera.y * near;
      flake.x = Math.round((x - Math.floor(x / width) * width - 10) * zoom) / zoom;
      const row = y - Math.floor(y / height) * height;
      flake.y = Math.round((row - 10) * zoom) / zoom;
      // They come from the ground, glow in gusts and burn out high up.
      const glow = 0.55 + 0.45 * Math.sin(time * 5.1 + seed * 2.9);
      flake.alpha = seed < amount * COUNT ? glow * Math.min(1, (row / height) * 2.2) : 0;
    });
  }
}
