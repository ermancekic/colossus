import { Container, Sprite } from 'pixi.js';
import { Head } from '../../generated/layout';
import { LANDSCAPES } from '../land/lands';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';
import type { Effects } from './effects';
import { between } from './rows';

/** A hare bolts when the beast's nose is this close. The nose is about here. */
const NOSE_X = 280;
const FRIGHT = 45;
const BOLT_SPEED = 105;

/** So many times more leaves fly in a full wind. */
const GUSTS = 6;

interface Animal {
  readonly sprite: Sprite;
  /** The landscape it lives in, as a position in the list of all. */
  readonly home: number;
  /** In the land. */
  x: number;
  readonly phase: number;
}

interface Flutterer extends Animal {
  readonly flutter: Clip;
}

interface Bolter extends Animal {
  readonly sit: Clip;
  readonly hop: Clip;
  hopping: boolean;
}

/** What flutters, hops and falls beside the way. Every landscape has its own, see land/lands.ts. */
export class Wildlife {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #back = new Container();
  readonly #front = new Container();
  readonly #flutterers: readonly Flutterer[];
  readonly #bolters: readonly Bolter[];
  /** Leaves that should have appeared by now. */
  #due = 0;

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    scene.layers.behind.addChild(this.#back);
    scene.layers.front.addChild(this.#front);
    this.#flutterers = LANDSCAPES.flatMap(({ flutterers }, home) =>
      flutterers.flatMap(({ art, count, tints }) => {
        const flutter = clipOf(scene.textures, art, 'fly');
        return Array.from({ length: count }, (_, i) => {
          const sprite = this.#front.addChild(new Sprite({ texture: flutter.frames[0]!, visible: false }));
          sprite.anchor.set(0.5);
          sprite.tint = tints[i % tints.length]!;
          return { sprite, home, flutter, x: -Infinity, phase: i * 1.7 };
        });
      }),
    );
    this.#bolters = LANDSCAPES.flatMap(({ bolters }, home) =>
      bolters.flatMap(({ art, count, tints }) => {
        const [sit, hop] = [clipOf(scene.textures, art, 'sit'), clipOf(scene.textures, art, 'hop')];
        return Array.from({ length: count }, (_, i) => {
          const sprite = this.#back.addChild(new Sprite({ texture: sit.frames[0]!, visible: false }));
          sprite.anchor.set(0.5, 1);
          sprite.tint = tints[i % tints.length]!;
          return { sprite, home, sit, hop, x: -Infinity, hopping: false, phase: i * 900 };
        });
      }),
    );
  }

  update(moment: Moment, step: number): void {
    const { current } = moment.frame;
    const here = current[Head.Biome]!;
    // Nothing gentle stays near a beast that smells of blood.
    const mild = current[Head.Cold]! < 100 && this.#scene.chill < 0.4 && this.#scene.tide.crimson < 0.5;
    const { weather } = this.#scene;
    const awake = mild && this.#scene.hours.dark < 0.5 && weather.power < 0.2;
    for (const animal of this.#flutterers) this.#fly(animal, moment, step, awake && animal.home === here);
    for (const animal of this.#bolters) this.#roam(animal, moment, step, mild && animal.home === here);
    if (current[Head.Cold] === 0) this.#shed(LANDSCAPES[here]!.leaves, step * (1 + 2 * this.#scene.chill));
  }

  destroy(): void {
    this.#back.destroy({ children: true });
    this.#front.destroy({ children: true });
  }

  /** `welcome`: whether a new one may come. Whoever is here already stays until we have passed. */
  #fly(animal: Flutterer, { beastX, clock }: Moment, step: number, welcome: boolean): void {
    const { left, right } = this.#scene;
    if (animal.x < beastX + left - 30) {
      animal.sprite.visible = welcome;
      if (!welcome) return;
      animal.x = beastX + (animal.x === -Infinity ? between(left, right) : between(right, right + 260));
    }
    const time = clock * 0.001 + animal.phase;
    animal.x += Math.sin(time * 0.9) * 9 * (step / 1000);
    animal.sprite.texture = frameAt(animal.flutter, clock + animal.phase * 500);
    animal.sprite.alpha = (1 - this.#scene.hours.night) * (1 - this.#scene.weather.at(animal.x - beastX));
    animal.sprite.position.set(
      this.#scene.groundX(animal.x + Math.sin(time * 2.3) * 7),
      Math.round((-14 + Math.sin(time * 1.7) * 7 + Math.sin(time * 5.1) * 3) * this.#scene.zoom) / this.#scene.zoom,
    );
  }

  #roam(animal: Bolter, { beastX, clock }: Moment, step: number, welcome: boolean): void {
    const { left, right } = this.#scene;
    const x = animal.x - beastX;
    if (x < left - 30 || (animal.hopping && x > right + 30)) {
      animal.sprite.visible = welcome;
      if (!welcome) return;
      animal.x = beastX + right + between(60, 700);
      animal.hopping = false;
      return;
    }
    animal.hopping ||= x < NOSE_X + FRIGHT && x > NOSE_X - 60;
    if (animal.hopping) animal.x += BOLT_SPEED * (step / 1000);
    animal.sprite.texture = frameAt(animal.hopping ? animal.hop : animal.sit, clock + animal.phase);
    animal.sprite.position.set(this.#scene.groundX(animal.x), 1);
  }

  #shed(perSecond: number, step: number): void {
    const { left, right, weather } = this.#scene;
    const width = right - left;
    const wind = Math.abs(weather.blows(right));
    this.#due += ((step / 1000) * perSecond * (1 + GUSTS * wind * wind) * width) / 640;
    if (this.#due < 1) return;
    this.#due -= 1;
    // A gust sweeps them along the whole road, long before it is here.
    if (Math.random() < wind) return this.#effects.leaves(right + 20 + 160 * Math.random(), -4, 40, 250, 1);
    // They drift backwards, so some have to start ahead of the screen.
    this.#effects.leaves(left + (width + 120) * Math.random(), -210, 0, 100, 1);
  }
}
