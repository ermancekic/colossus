import { Container, Sprite } from 'pixi.js';
import { onGround } from '../camera';
import type { Foot } from './gait';
import { shadowTexture } from '../light/shadow';
import { clamp } from '../math';

/** The light comes from the upper right. */
const CAST = -7;

/** Soft patches on the ground that hold the feet and the body down. */
export class Shadows {
  readonly view = new Container();
  readonly #body = shade(640, 26, 0.42, 5);
  readonly #core = shade(400, 13, 0.24, 3);
  readonly #feet = [shade(46, 7, 0.5), shade(46, 7, 0.5), shade(44, 6, 0.4), shade(44, 6, 0.4)];

  constructor() {
    this.view.addChild(this.#body, this.#core, ...this.#feet);
    // The sun is low, so the shadow of the body reaches far back.
    this.#body.position.set(-62, 5);
    this.#core.position.set(CAST - 4, 2);
  }

  update(feet: readonly Foot[], beastX: number, zoom: number, sunk: number): void {
    // The lower the body, the darker the ground under it.
    const low = clamp(sunk / 40, 0, 1);
    this.#body.alpha = 0.42 + 0.2 * low;
    this.#core.alpha = 0.24 + 0.36 * low;
    feet.forEach((foot, i) => {
      const patch = this.#feet[i]!;
      const x = onGround(foot.x, beastX, zoom);
      patch.position.set(x + CAST - Math.round(foot.lift * 0.4), foot.near ? 4 : -3);
      patch.alpha = (foot.near ? 0.5 : 0.4) * (1 - 0.6 * clamp(foot.lift / 10, 0, 1));
    });
  }
}

function shade(width: number, height: number, alpha: number, steps = 2): Sprite {
  const sprite = new Sprite(shadowTexture(width, height, steps));
  sprite.anchor.set(0.5);
  sprite.alpha = alpha;
  return sprite;
}
