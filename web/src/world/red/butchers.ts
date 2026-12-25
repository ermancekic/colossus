import { Container, Sprite, Texture } from 'pixi.js';
import { people, zealots } from '../../assets/manifest';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { clamp, lerp, smoothstep } from '../math';
import type { Scene } from '../scene';

const ROPE = 0xe6cf93;
const POLE = 0x3b2b36;
const TIP = 0xdfe5d8;
/** Length of a goad, and how far it is drawn back before the thrust. */
const LENGTH = 34;
const DRAWN = 15;

/** Who does it: somebody on a rope with a knife, and two with spiked poles. All of them come and go with the deed. */
export class Butchers {
  readonly #scene: Scene;
  readonly #box = new Container();
  readonly #rope = line(ROPE);
  readonly #cutter = new Sprite();
  readonly #goaders: readonly { body: Sprite; pole: Sprite; tip: Sprite }[];
  readonly #kind: Clip;
  readonly #devoted: Clip;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#kind = clipOf(scene.textures, people['idle-0']!, 'work');
    this.#devoted = clipOf(scene.textures, zealots['zealot-0']!, 'work');
    this.#cutter.anchor.set(0.5, 1);
    this.#goaders = [0, 1].map(() => {
      const body = new Sprite();
      body.anchor.set(0.5, 1);
      const pole = line(POLE);
      const tip = line(TIP);
      return { body, pole, tip };
    });
    this.#box.addChild(this.#rope, this.#cutter);
    for (const { pole, tip, body } of this.#goaders) this.#box.addChild(pole, tip, body);
    this.hide();
    scene.layers.aboveTown.addChild(this.#box);
  }

  hide(): void {
    this.#box.visible = false;
  }

  /** Lets himself down to the cut at (x, y), strikes at `strike` milliseconds and is pulled up again by `end`. */
  cut(x: number, y: number, age: number, strike: number, end: number): void {
    this.#box.visible = true;
    this.#show(true, false);
    const top = this.#scene.back.surface(x) - 4;
    // He hangs beside the cut, with the knife hand towards it.
    const hang = y + 9;
    const down = smoothstep(0, strike * 0.7, age) * (1 - smoothstep(end * 0.62, end, age));
    const feet = Math.round(lerp(top, hang, down));
    const at = Math.round(x - 12);
    this.#cutter.position.set(at, feet);
    this.#cutter.alpha = clamp(Math.min(age, end - age) / 140, 0, 1);
    const clip = this.#clip;
    // The stroke of the animation falls together with the cut.
    const swing = age - strike + clip.length * 0.5;
    this.#cutter.texture = swing >= 0 && swing < clip.length ? frameAt(clip, swing) : clip.frames[0]!;
    this.#rope.position.set(at, top);
    this.#rope.scale.set(1, Math.max(1, feet - top - 11));
    this.#rope.alpha = this.#cutter.alpha;
  }

  /** Two of them thrust at (x, y): the first at `strike` milliseconds, the other a moment later. */
  goad(x: number, age: number, strike: number, gap: number, end: number): void {
    this.#box.visible = true;
    this.#show(false, true);
    const { back } = this.#scene;
    this.#goaders.forEach(({ body, pole, tip }, i) => {
      const at = Math.round(x - 17 * i);
      const ground = back.surface(at);
      const hit = strike + gap * i;
      const drawn = smoothstep(0, hit * 0.7, age) * (1 - clamp((age - hit * 0.82) / (hit * 0.18), 0, 1) ** 2);
      const alpha = clamp(Math.min(age, end - age) / 140, 0, 1);
      const clip = this.#clip;
      body.texture = frameAt(clip, clamp(age - hit + clip.length * 0.5, 0, clip.length - 1));
      body.position.set(at, ground);
      body.alpha = pole.alpha = tip.alpha = alpha;
      // Steeply down past the feet, into the shoulder.
      const angle = -0.42;
      const slide = -DRAWN * drawn;
      for (const [part, from, length] of [
        [pole, slide - 12, LENGTH],
        [tip, slide - 12 + LENGTH, 6],
      ] as const) {
        part.rotation = angle;
        part.scale.set(part === tip ? 1 : 2, length);
        part.position.set(at + 5 - Math.sin(angle) * from, ground - 2 + Math.cos(angle) * from);
      }
    });
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  get #clip(): Clip {
    return this.#scene.tide.crimson > 0.5 ? this.#devoted : this.#kind;
  }

  #show(cutter: boolean, goaders: boolean): void {
    this.#cutter.visible = this.#rope.visible = cutter;
    for (const { body, pole, tip } of this.#goaders) body.visible = pole.visible = tip.visible = goaders;
  }
}

function line(color: number): Sprite {
  const sprite = new Sprite(Texture.WHITE);
  sprite.tint = color;
  sprite.anchor.set(0.5, 0);
  return sprite;
}
