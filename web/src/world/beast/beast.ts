/** The beast with the town on its back. */
import { Container, RenderTexture, Sprite, type Renderer } from 'pixi.js';
import { BEAST_JOINTS, beast as art, type SpriteSpec } from '../../assets/manifest';
import type { Back, BeastPose, Moment, TextureStore } from '../scene';

/** Size of the beast's own 1x picture and where its centre stands in it. */
const WIDTH = 608;
const HEIGHT = 368;
const ORIGIN_X = 272;
const ORIGIN_Y = 336;

const [CENTER_X, CENTER_Y] = BEAST_JOINTS.backCenter;

/** The back line of the torso picture, relative to its highest point. */
const BACK_BEND = 12;
const BACK_REACH = 160;

export class Beast implements Back, BeastPose {
  /** To be placed in the stage with its origin at the beast's centre on the ground. */
  readonly view = new Container();
  readonly town = new Container();
  readonly aboveTown = new Container();
  readonly #body = new Container();
  readonly #picture = RenderTexture.create({ width: WIDTH, height: HEIGHT, scaleMode: 'nearest' });

  constructor(textures: TextureStore) {
    const joint = (spec: SpriteSpec, [x, y]: readonly [number, number]) => {
      const sprite = new Sprite(textures.one(spec));
      sprite.position.set(x - CENTER_X, y - CENTER_Y - BEAST_JOINTS.backHeight);
      return sprite;
    };
    this.#body.addChild(
      joint(art.torso, BEAST_JOINTS.backCenter),
      this.town,
      joint(art.ridge, BEAST_JOINTS.ridge),
      this.aboveTown,
    );
    this.#body.position.set(ORIGIN_X, ORIGIN_Y);
    const sprite = new Sprite(this.#picture);
    sprite.position.set(-ORIGIN_X, -ORIGIN_Y);
    this.view.addChild(sprite);
  }

  readonly lag = 0;
  readonly horn = { x: 230, y: -165 };
  readonly nose = { x: 280, y: -102 };

  partAt(x: number, y: number): 'head' | 'body' | null {
    if (x > 195 && x < 285 && y > -180 && y < -75) return 'head';
    if (x > -190 && x < 190 && y > this.surface(x) && y < 0) return 'body';
    return null;
  }

  surface(x: number): number {
    return Math.round(-BEAST_JOINTS.backHeight + BACK_BEND * (x / BACK_REACH) ** 2);
  }

  update(moment: Moment): void {
    void moment;
  }

  /** Draws the 1x pictures. Call after the town has been updated. */
  draw(renderer: Renderer): void {
    renderer.render({ container: this.#body, target: this.#picture, clear: true, clearColor: [0, 0, 0, 0] });
  }

  destroy(): void {
    this.#body.destroy({ children: true });
    this.view.destroy({ children: true });
    this.#picture.destroy(true);
  }
}
