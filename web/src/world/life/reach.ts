import { Container, Sprite, Texture } from 'pixi.js';
import { foes, fx } from '../../assets/manifest';
import type { Scene } from '../scene';
import { clamp } from '../math';

/** From the middle of the back to where it ends for a peg. */
const BACK = 164;
const CHALK = 0xfff8e1;
/** Length of a dash of chalk and of the gap behind it. */
const DASH = 5;
const GAP = 4;
/** Pixels below the edge of the back at which the line runs over the fur. */
const BELOW = 13;
/** An end beyond the picture is shown at its edge. */
const INSET = 20;
const APPEARS_MS = 140;
/** Where they like to climb one hook hangs beside the other, each with a piece of rope. */
const HOOK = 0xff9d7a;
const ROPE = 0xe6cf93;
const INK = 0x231a2b;
/** From one hook to the next, how long the rope is, and how far below the edge the hook has bitten. */
const EVERY = 30;
const HANGS = 34;
const BITES = 3;

type Ends = readonly [from: number, to: number];

/** Marks how far a post can fight: a line of chalk over the flank, and a peg at both ends. And where it is needed. */
export class Reach {
  readonly #scene: Scene;
  /** Whatever lies on the beast is drawn with it, the rest stands on the road. */
  readonly #onBack = new Container({ visible: false });
  readonly #onRoad = new Container({ visible: false });
  readonly #dashes: Sprite[] = [];
  readonly #hooks: Container[] = [];
  readonly #chalk: readonly Sprite[];
  readonly #pegs: readonly Sprite[];
  #shown = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    const { textures, layers } = scene;
    const ends = (tag: 'chalk' | 'peg', box: Container) =>
      [-1, 1].map((side) => {
        const end = box.addChild(new Sprite(textures.tag(fx.reach, tag)[0]!));
        end.scale.x = side;
        return end;
      });
    this.#chalk = ends('chalk', this.#onBack);
    this.#pegs = ends('peg', this.#onRoad);
    layers.aboveTown.addChild(this.#onBack);
    layers.front.addChild(this.#onRoad);
  }

  /** `ends`: units from the beast's centre, `null` for nothing. `weak`: the same for every stretch they like to climb. */
  show(ends: Ends | null, weak: readonly Ends[], realDt: number): void {
    this.#shown = ends ? Math.min(1, this.#shown + realDt / APPEARS_MS) : 0;
    this.#onBack.visible = this.#onRoad.visible = ends !== null;
    if (!ends) return;
    this.#onBack.alpha = this.#onRoad.alpha = this.#shown;
    const { left, right, back } = this.#scene;
    for (const i of [0, 1] as const) {
      const x = clamp(ends[i], left + INSET, right - INSET);
      const onBack = Math.abs(ends[i]) <= BACK;
      this.#chalk[i]!.visible = onBack;
      this.#pegs[i]!.visible = !onBack;
      this.#chalk[i]!.position.set(Math.round(x), back.surface(x) + BELOW + 4);
      this.#pegs[i]!.position.set(Math.round(x), 3);
    }
    const from = Math.max(ends[0], -BACK) + 12;
    const to = Math.min(ends[1], BACK) - 12;
    let used = 0;
    for (let x = from; x < to; x += DASH + GAP) {
      const dash = (this.#dashes[used] ??= this.#onBack.addChildAt(new Sprite(Texture.WHITE), 0));
      used++;
      dash.visible = true;
      dash.tint = CHALK;
      dash.setSize(Math.min(DASH, to - x), 1);
      dash.position.set(Math.round(x), back.surface(x) + BELOW);
    }
    for (let i = used; i < this.#dashes.length; i++) this.#dashes[i]!.visible = false;
    let hung = 0;
    for (const [left, right] of weak) {
      const count = Math.max(1, Math.round((right - left) / EVERY));
      for (let i = 0; i < count; i++) {
        const x = left + ((i + 0.5) * (right - left)) / count;
        const hook = (this.#hooks[hung++] ??= this.#hang());
        hook.position.set(Math.round(x), back.surface(x) + BITES);
        hook.visible = true;
      }
    }
    for (let i = hung; i < this.#hooks.length; i++) this.#hooks[i]!.visible = false;
  }

  #hang(): Container {
    const box = this.#onBack.addChildAt(new Container(), 0);
    for (const [tint, width] of [
      [INK, 3],
      [ROPE, 1],
    ] as const) {
      const rope = box.addChild(new Sprite({ texture: Texture.WHITE, tint }));
      rope.setSize(width, HANGS);
      rope.position.set(-(width >> 1), 4);
    }
    box.addChild(new Sprite({ texture: this.#scene.textures.one(foes.hook), tint: HOOK }));
    return box;
  }

  destroy(): void {
    this.#onBack.destroy({ children: true });
    this.#onRoad.destroy({ children: true });
  }
}
