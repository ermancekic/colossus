import { Container, NineSliceSprite, Sprite } from 'pixi.js';
import { DECK_HEIGHT, ui } from '../../assets/manifest';
import type { Scene } from '../scene';
import { Words } from '../words';
import type { Building } from './building';
import type { Effects } from './effects';

/** Corners of the board that keep their size, its height, and the wood beside the name with a nail on each side. */
const CORNER = 8;
const HEIGHT = 18;
const MARGIN = 9;
const NAIL = 5;
/** On a deck it hangs so far above the foot, across the beam. Everywhere else right below the walls, so that these can be seen. */
const ON_BEAM = DECK_HEIGHT + 3;

/** Real milliseconds: first the new house can be seen, then the board comes, gets one nail, another, and is read. */
const COMES_MS = 700;
const NAILS_MS = [900, 1450] as const;
const FADES_MS = 5200;
const GONE_MS = 5600;
/** Pixels it falls into its place, and pixels its far end sags as long as it hangs on one nail. */
const FALL = 16;
const SAG = 7;

interface Sign {
  readonly box: Container;
  readonly building: Building;
  readonly width: number;
  age: number;
  /** Nails that hold it. */
  nails: number;
}

/** Whose name a building bears: a board is nailed on below it, and can be read for a moment. */
export class Signs {
  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #layer = new Container();
  readonly #words = new Words();
  readonly #signs: Sign[] = [];

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    scene.layers.aboveTown.addChild(this.#layer);
  }

  nail(building: Building, name: string): void {
    const word = new Sprite(this.#words.write(name));
    const width = word.width + 2 * MARGIN;
    const board = new NineSliceSprite({
      texture: this.#scene.textures.tag(ui.button, 'normal')[0]!,
      leftWidth: CORNER,
      rightWidth: CORNER,
      topHeight: CORNER,
      bottomHeight: CORNER,
      width,
      height: HEIGHT,
    });
    word.position.set(MARGIN, 0);
    // The first nail is the point it hangs on.
    const box = this.#layer.addChild(new Container({ visible: false, pivot: { x: NAIL, y: NAIL } }));
    box.addChild(board, word);
    this.#signs.push({ box, building, width, age: 0, nails: 0 });
  }

  /** `ms`: real time, however fast the game runs, or nobody could read it. None passes while it is paused. */
  update(ms: number): void {
    for (let i = this.#signs.length - 1; i >= 0; i--) {
      const sign = this.#signs[i]!;
      sign.age += ms;
      if (sign.age < GONE_MS && !sign.building.root.destroyed) this.#hang(sign);
      else {
        sign.box.destroy({ children: true });
        this.#signs.splice(i, 1);
      }
    }
  }

  destroy(): void {
    this.#layer.destroy({ children: true });
    this.#words.destroy();
  }

  #hang(sign: Sign): void {
    const { box, building, width, age } = sign;
    const { calm } = this.#scene;
    box.visible = age >= COMES_MS;
    if (!box.visible) return;
    const left = Math.round(building.root.x - width / 2) + NAIL;
    const top = building.root.y - (building.kind === 'deck' ? ON_BEAM : -1) + NAIL;
    while (sign.nails < NAILS_MS.length && age >= NAILS_MS[sign.nails]!) {
      const x = sign.nails === 0 ? left : left + width - 2 * NAIL;
      this.#effects.crumbs('wood', x, top, 0, 5);
      this.#effects.dust(x, top + 6, 8, 2);
      sign.nails++;
    }
    const falls = calm || sign.nails > 0 ? 0 : 1 - (age - COMES_MS) / (NAILS_MS[0] - COMES_MS);
    // Swings on its first nail until the second one holds it.
    const sags = calm || sign.nails > 1 ? 0 : SAG + (sign.nails > 0 ? 3 * Math.cos((age - NAILS_MS[0]) / 70) : 0);
    box.position.set(left, top - Math.round(FALL * falls));
    // Sheared like everything that leans here: turned letters would lose their pixels.
    box.skew.y = Math.atan2(sags, width);
    box.alpha = Math.min(1, (GONE_MS - age) / (GONE_MS - FADES_MS));
  }
}
