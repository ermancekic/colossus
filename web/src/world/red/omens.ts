/** What the Red Way does to sky, light and air. One for the whole world view, it outlives the sessions. */
import { Container, type Renderer } from 'pixi.js';
import { red } from '../../assets/manifest';
import type { Camera } from '../camera';
import { Distant } from '../land/distant';
import { MOON, moonHeight } from '../land/land';
import type { Moment, TextureStore } from '../scene';
import { Embers } from './embers';
import { Gloom } from './gloom';
import { RedSky } from './red-sky';
import type { Tide } from './tide';
import { Wave } from './wave';

const NO_FROST = -1e6;
/** The moon is a shape in the red haze first, then it comes out. */
const HAZE = [0.3, 0.09, 0.13] as const;

export class Omens {
  /** Behind all clouds and mountains, over the sky and the moon of the day. */
  readonly heavens = new Container();
  /** Over everything. */
  readonly view = new Container();
  readonly gloom: Gloom;
  readonly wave: Wave;
  readonly #sky: RedSky;
  readonly #moon: Distant;
  readonly #embers: Embers;

  constructor(textures: TextureStore) {
    const dome = textures.one(red.dome);
    this.gloom = new Gloom(dome.source);
    this.wave = new Wave(dome.source);
    this.#sky = new RedSky(dome);
    this.#moon = new Distant(textures.one(red.moon), 0, 0);
    this.#moon.haze(HAZE, 0.1, 0.3, 0);
    this.#embers = new Embers(textures);
    this.heavens.addChild(this.#sky.painting.view, this.#moon.view);
    this.view.addChild(this.gloom.painting.view, this.wave.view, this.#embers.view);
  }

  fit(camera: Camera): void {
    this.#sky.fit(camera);
    this.gloom.fit(camera);
  }

  /** Paints what is not drawn right onto the screen. Call before the stage is drawn. */
  draw(renderer: Renderer): void {
    this.#sky.painting.draw(renderer);
    this.gloom.painting.draw(renderer);
  }

  reset(): void {
    this.gloom.reset();
    this.wave.stop();
  }

  /** `step`: milliseconds of game time. */
  update(tide: Tide, { beastX, realDt, dt }: Moment, step: number, camera: Camera): void {
    const { crimson, reign } = tide;
    this.#sky.update(reign, realDt, camera);
    this.#moon.place(MOON.x, -moonHeight(camera), MOON.parallax, MOON.sink, reign * reign, NO_FROST, camera);
    this.#embers.update(0.35 * crimson + 0.65 * reign, beastX, dt, camera);
    this.gloom.update(tide, camera);
    this.wave.update(step, camera);
  }
}
