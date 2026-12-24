import { Container, Sprite } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { BIOME } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';
import type { Effects } from './effects';
import { between } from './rows';

const MEADOW = BIOME.indexOf('meadow');
const BUTTERFLIES = 5;
const BUTTERFLY_TINTS = [0xffffff, 0xf0deb4, 0xe8785a];
const HARES = 2;
/** A hare bolts when the beast's nose is this close. The nose is about here. */
const NOSE_X = 280;
const FRIGHT = 45;
const HARE_SPEED = 105;
/** Falling leaves per second on a screen of 640 units. */
const LEAVES_PER_SECOND = 0.9;

interface Butterfly {
  readonly sprite: Sprite;
  /** In the land. */
  x: number;
  readonly phase: number;
}

interface Hare {
  readonly sprite: Sprite;
  x: number;
  hopping: boolean;
  phase: number;
}

/** What flutters and hops beside the way. */
export class MeadowLife {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #back = new Container();
  readonly #front = new Container();
  readonly #flutter: Clip;
  readonly #sit: Clip;
  readonly #hop: Clip;
  readonly #butterflies: Butterfly[];
  readonly #hares: Hare[];
  /** Leaves or flakes that should have appeared by now. */
  #due = 0;

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    this.#flutter = clipOf(scene.textures, fx.butterfly, 'fly');
    this.#sit = clipOf(scene.textures, fx.hare, 'sit');
    this.#hop = clipOf(scene.textures, fx.hare, 'hop');
    scene.layers.behind.addChild(this.#back);
    scene.layers.front.addChild(this.#front);
    this.#butterflies = Array.from({ length: BUTTERFLIES }, (_, i) => {
      const sprite = this.#front.addChild(new Sprite({ texture: this.#flutter.frames[0]!, visible: false }));
      sprite.anchor.set(0.5);
      sprite.tint = BUTTERFLY_TINTS[i % BUTTERFLY_TINTS.length]!;
      return { sprite, x: -Infinity, phase: i * 1.7 };
    });
    this.#hares = Array.from({ length: HARES }, (_, i) => {
      const sprite = this.#back.addChild(new Sprite({ texture: this.#sit.frames[0]!, visible: false }));
      sprite.anchor.set(0.5, 1);
      return { sprite, x: -Infinity, hopping: false, phase: i * 900 };
    });
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    const mild = current[Head.Biome] === MEADOW && current[Head.Cold]! < 100;
    for (const butterfly of this.#butterflies) this.#fly(butterfly, moment, step, mild);
    for (const hare of this.#hares) this.#roam(hare, moment, step, mild);
    this.#fall(current[Head.Cold]! / 1000, step);
  }

  destroy(): void {
    this.#back.destroy({ children: true });
    this.#front.destroy({ children: true });
  }

  #fly(butterfly: Butterfly, { beastX, clock }: Moment, step: number, mild: boolean): void {
    const { left, right } = this.#scene;
    if (butterfly.x < beastX + left - 30) {
      butterfly.sprite.visible = mild;
      if (!mild) return;
      butterfly.x = beastX + (butterfly.x === -Infinity ? between(left, right) : between(right, right + 260));
    }
    const time = clock * 0.001 + butterfly.phase;
    butterfly.x += Math.sin(time * 0.9) * 9 * (step / 1000);
    butterfly.sprite.texture = frameAt(this.#flutter, clock + butterfly.phase * 500);
    butterfly.sprite.position.set(
      this.#scene.groundX(butterfly.x + Math.sin(time * 2.3) * 7),
      Math.round((-14 + Math.sin(time * 1.7) * 7 + Math.sin(time * 5.1) * 3) * this.#scene.zoom) / this.#scene.zoom,
    );
  }

  #roam(hare: Hare, { beastX, clock }: Moment, step: number, mild: boolean): void {
    const { left, right } = this.#scene;
    const x = hare.x - beastX;
    if (x < left - 30 || (hare.hopping && x > right + 30)) {
      hare.sprite.visible = mild;
      if (!mild) return;
      hare.x = beastX + right + between(60, 700);
      hare.hopping = false;
      return;
    }
    hare.hopping ||= x < NOSE_X + FRIGHT && x > NOSE_X - 60;
    if (hare.hopping) hare.x += HARE_SPEED * (step / 1000);
    hare.sprite.texture = frameAt(hare.hopping ? this.#hop : this.#sit, clock + hare.phase);
    hare.sprite.position.set(this.#scene.groundX(hare.x), 1);
  }

  /** Leaves in mild air, snow when the frost comes close. */
  #fall(cold: number, step: number): void {
    const { left, right } = this.#scene;
    const width = right - left;
    const perSecond = cold > 0 ? 3 + cold * 16 : LEAVES_PER_SECOND;
    this.#due += ((step / 1000) * perSecond * width) / 640;
    for (; this.#due >= 1; this.#due--) {
      // They drift backwards, so some have to start ahead of the screen.
      const x = left + (width + 120) * Math.random();
      if (cold > 0) this.#effects.flake(x, between(-330, -120));
      else this.#effects.leaves(x, -210, 0, 100, 1);
    }
  }
}
