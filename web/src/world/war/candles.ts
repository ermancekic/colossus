import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { foes, peopleExtras } from '../../assets/manifest';
import type { Point, Scene, TextureStore } from '../scene';
import type { FigureLook } from './foe-looks';
import { Glow } from './glow';

/** The candlestick in the hand of the one who has it drawn there: left, top, width and height in his first step. */
const STICK = [14, 5, 5, 9] as const;
/** From there to its flame. */
const FLAME = { x: 2.5, y: 0 } as const;
/** Where it is held by somebody who stands and listens. */
const LISTENING: Point = { x: 1, y: -12 };
const LIGHT = 0xffb648;
const TIP = 0xfff8e1;
/** Units it shines around the flame, and on whoever carries it and on the road. */
const NEAR = 11;
const FAR = 46;
/** Over the head hangs the bubble that we know from our own tents at night. It rises and falls with his breath. */
const BUBBLE = { x: 2, y: -17, breath: 0.0019 } as const;

export interface Dreamer {
  /** Asleep, or somebody who is awake and looks after us at the end of the journey. */
  readonly dreams: boolean;
  /** The picture that is shown. */
  readonly tag: string;
  readonly look: FigureLook;
  readonly id: number;
  /** Which of its pictures it has. */
  readonly picture: number;
  readonly direction: number;
  /** Which step of its walk is shown. */
  readonly step: number;
  /** How far it stands in the dark of a door, 0..1. */
  readonly inside: number;
}

/** The candlestick alone, for those who have none in their picture. */
export function candlestick(textures: TextureStore): Texture {
  const { source, frame } = textures.tag(foes['hushed-1'], 'walk')[0]!;
  const [left, top, width, height] = STICK;
  return new Texture({ source, frame: new Rectangle(frame.x + left, frame.y + top, width, height) });
}

/** Where the candlestick is held, from the feet to its top left corner, looking to the right. It goes up and down with every step. */
export function heldAt({ look, tag, picture, step }: Pick<Dreamer, 'look' | 'tag' | 'picture' | 'step'>): Point {
  if (tag === 'listen') return LISTENING;
  const { x, y } = look.candle![picture]!;
  return { x, y: y - (step % 2) };
}

/**
 * Those who walk in their sleep. A small light in the hand and the bubble over the
 * head tell them from those who look for us, and those have a red edge. At the gate
 * of the Sunvale they stand with their lights and look after us.
 */
export class Candles {
  readonly #scene: Scene;
  readonly #glow: Glow;
  readonly #flames = new Container();
  readonly #bubbles = new Container();
  readonly #asleep: Texture;
  readonly #lit: { readonly flame: Container; readonly bubble: Sprite }[] = [];
  #used = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#asleep = scene.textures.tag(peopleExtras.thought, 'tired')[0]!;
    this.#glow = new Glow(scene, scene.layers.shine);
    scene.layers.shine.addChild(this.#flames);
    scene.layers.signs.addChild(this.#bubbles);
  }

  /** Lights the one in the hand of this one, for this picture. `feet`: where he is drawn. `share`: of the light around it. */
  light(dreamer: Dreamer, feet: Point, clock: number, share = 1): void {
    const { id, direction, dreams, inside } = dreamer;
    const { flame, bubble } = this.#lit[this.#used] ?? this.#add();
    this.#used++;
    const time = clock + id * 170;
    const held = heldAt(dreamer);
    const x = feet.x + direction * (held.x + FLAME.x);
    const y = feet.y + held.y + FLAME.y;
    const flicker = this.#scene.calm ? 1 : 0.86 + 0.08 * Math.sin(time * 0.013) + 0.06 * Math.sin(time * 0.0051);
    flame.visible = true;
    flame.position.set(x, y);
    // It bends now and then, as in a draft.
    flame.children[1]!.x = !this.#scene.calm && Math.sin(time * 0.0043) > 0.7 ? -direction : 0;
    this.#glow.shine(x, y, NEAR, LIGHT, share * flicker);
    this.#glow.shine(x, y + 5, FAR, LIGHT, 0.5 * share * flicker);
    bubble.visible = dreams && inside === 0;
    const breath = this.#scene.calm ? 0 : Math.round(Math.sin(time * BUBBLE.breath));
    bubble.position.set(feet.x + BUBBLE.x, feet.y + BUBBLE.y + breath);
  }

  /** Call once all of this picture are known. */
  settle(): void {
    for (let i = this.#used; i < this.#lit.length; i++)
      this.#lit[i]!.flame.visible = this.#lit[i]!.bubble.visible = false;
    this.#used = 0;
    this.#glow.settle();
  }

  destroy(): void {
    this.#flames.destroy({ children: true });
    this.#bubbles.destroy({ children: true });
    this.#glow.destroy();
  }

  #add() {
    const flame = this.#flames.addChild(new Container());
    const [root, tip] = [LIGHT, TIP].map(
      (tint, i) => new Sprite({ texture: Texture.WHITE, tint, anchor: { x: 0.5, y: i } }),
    );
    root!.setSize(1, 1);
    tip!.setSize(1, 2);
    flame.addChild(root!, tip!);
    const bubble = this.#bubbles.addChild(new Sprite(this.#asleep));
    bubble.anchor.copyFrom(this.#asleep.defaultAnchor!);
    const lit = { flame, bubble };
    this.#lit.push(lit);
    return lit;
  }
}
