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
  readonly #body = shade(400, 13, 0.3);
  readonly #feet = [shade(46, 7, 0.5), shade(46, 7, 0.5), shade(44, 6, 0.4), shade(44, 6, 0.4)];

  constructor() {
    this.view.addChild(this.#body, ...this.#feet);
    this.#body.position.set(CAST - 4, 1);
  }

  update(feet: readonly Foot[], beastX: number, zoom: number, sunk: number): void {
    // The lower the body, the darker the ground under it.
    this.#body.alpha = 0.3 + 0.3 * clamp(sunk / 40, 0, 1);
    feet.forEach((foot, i) => {
      const patch = this.#feet[i]!;
      const x = onGround(foot.x, beastX, zoom);
      patch.position.set(x + CAST - Math.round(foot.lift * 0.4), foot.near ? 4 : -3);
      patch.alpha = (foot.near ? 0.5 : 0.4) * (1 - 0.6 * clamp(foot.lift / 10, 0, 1));
    });
  }
}

function shade(width: number, height: number, alpha: number): Sprite {
  const sprite = new Sprite(shadowTexture(width, height));
  sprite.anchor.set(0.5);
  sprite.alpha = alpha;
  return sprite;
}
