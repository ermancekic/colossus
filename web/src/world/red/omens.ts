/** What the Red Way and great fires do to sky, light and air. One for the whole world view, it outlives the sessions. */
import { Container, type Renderer } from 'pixi.js';
import { red } from '../../assets/manifest';
import type { Camera } from '../camera';
import { Pall } from '../light/pall';
import { Distant } from '../land/distant';
import { MOON, moonHeight } from '../land/land';
import { approach } from '../math';
import type { Moment, TextureStore } from '../scene';
import { Embers } from './embers';
import { Gloom } from './gloom';
import { RedSky } from './red-sky';
import type { Tide } from './tide';
import { Wave } from './wave';

const NO_FROST = -1e6;
/** In the shared dream the red moon rises beside the pale one: so many units apart, and so slowly. */
const DREAM_APART = 210;
const DREAM_LOWER = 74;
const DREAM_MS = 2600;
/** The moon is a shape in the red haze first, then it comes out. */
const HAZE = [0.3, 0.09, 0.13] as const;

export class Omens {
  /** Behind all clouds and mountains, over the sky and the moon of the day. */
  readonly heavens = new Container();
  /** Over everything. */
  readonly view = new Container();
  readonly gloom: Gloom;
  readonly wave: Wave;
  /** The smoke over a burning road. It is drawn between the land and the beast. */
  readonly pall: Pall;
  /** All of us dream the same dream: it grows dark, and two moons stand in the sky. */
  dreams = false;
  #dream = 0;
  readonly #sky: RedSky;
  readonly #moon: Distant;
  readonly #embers: Embers;

  /** `lamps`: their light lies over the gloom, and below everything that shines by itself. */
  constructor(textures: TextureStore, lamps: Container) {
    const dome = textures.one(red.dome);
    this.gloom = new Gloom(dome.source);
    this.wave = new Wave(dome.source);
    this.pall = new Pall(dome.source);
    this.#sky = new RedSky(dome);
    this.#moon = new Distant(textures.one(red.moon), 0, 0);
    this.#moon.haze(HAZE, 0.1, 0.3, 0);
    this.#embers = new Embers(textures);
    this.heavens.addChild(this.#sky.painting.view, this.#moon.view);
    this.view.addChild(this.gloom.painting.view, lamps, this.wave.view, this.#embers.view);
  }

  fit(camera: Camera): void {
    this.#sky.fit(camera);
    this.gloom.fit(camera);
    this.pall.fit(camera);
  }

  /** Paints what is not drawn right onto the screen. Call before the stage is drawn. */
  draw(renderer: Renderer): void {
    this.#sky.painting.draw(renderer);
    this.gloom.painting.draw(renderer);
    this.pall.painting.draw(renderer);
  }

  reset(): void {
    this.gloom.reset();
    this.wave.stop();
    this.pall.reset();
    this.dreams = false;
    this.#dream = 0;
  }

  /** `night` and `chill`: how dark it is, and how strongly the frost is felt, 0..1. `step`: milliseconds of game time. */
  update(tide: Tide, night: number, chill: number, { beastX, realDt, dt }: Moment, step: number, camera: Camera): void {
    const { crimson, reign } = tide;
    this.#sky.update(reign, realDt, camera);
    this.#dream = approach(this.#dream, this.dreams ? 1 : 0, dt / DREAM_MS);
    // Under the Red Colossus it stands where the pale one was, in a dream beside it.
    const aside = this.#dream * (1 - reign);
    const shown = Math.max(reign * reign, this.#dream);
    const [x, y] = [MOON.x + DREAM_APART * aside, moonHeight(camera) - DREAM_LOWER * aside];
    this.#moon.place(x, -y, MOON.parallax, MOON.sink, shown, NO_FROST, camera);
    this.gloom.dream = this.#dream;
    this.#embers.update(0.35 * crimson + 0.65 * reign, beastX, dt, camera);
    this.gloom.update(tide, night, chill, camera);
    this.wave.update(step, camera);
    this.pall.update(reign, step, camera);
  }
}
