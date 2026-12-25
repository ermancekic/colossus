/**
 * Whoever means harm but is still outside the picture gets a small board at
 * the edge it will come from: the worst of them and how many there are.
 */
import { Container, Sprite, type Texture } from 'pixi.js';
import { ui, uiWar } from '../assets/manifest';
import { FOE_KIND, type FoeKind } from '../generated/types';
import type { Camera } from './camera';
import { clipOf, frameAt, type Clip } from './life/clips';
import { approach } from './math';
import type { TextureStore } from './scene';
import type { Threat } from './watch';
import { Words } from './words';

/** The worst first: it stands for all of them. */
const MENACE: readonly FoeKind[] = ['wyrm', 'troll', 'cart', 'butcher', 'reaver', 'archer', 'crow', 'hound'];
/** Whoever is this close to the edge already counts as seen. */
const SEEN = 5;
const APPEARS_MS = 240;
/** Distance of the board's point to the edge of the picture and its height above the walking line, in units. */
const INSET = 2;
const HEIGHT = 30;
/** On the board that points to the left: the middle of its recess, and of the free wood where the number stands. */
const RECESS = 18;
const FREE = 33;
/** Beyond the board a click still counts so far. */
const GRASP = 5;
/** These get the red board. */
const TERRIBLE: readonly FoeKind[] = ['wyrm', 'troll', 'cart', 'butcher'];

export type Side = -1 | 1;

interface Mark {
  readonly side: Side;
  readonly root: Container;
  readonly board: Sprite;
  readonly icon: Sprite;
  readonly number: Sprite;
  shown: number;
  terrible: boolean;
  /** Its point, in device pixels. */
  x: number;
  y: number;
}

/** How many of them are beyond this edge of the picture, and the worst of those. */
export function beyond(threats: readonly Threat[], side: Side, edge: number): { count: number; worst: FoeKind } {
  let count = 0;
  let worst = MENACE.length - 1;
  for (const { kind, x } of threats) {
    if ((x - edge) * side < SEEN) continue;
    count++;
    worst = Math.min(worst, MENACE.indexOf(kind));
  }
  return { count, worst: MENACE[worst]! };
}

export class EdgeMarks {
  readonly view = new Container();
  readonly #icons: readonly Texture[];
  readonly #calm: Texture;
  readonly #alarm: Clip;
  readonly #words = new Words();
  readonly #marks: readonly Mark[];
  #zoom = 1;

  constructor(textures: TextureStore) {
    this.#icons = FOE_KIND.map((kind) => textures.tag(uiWar.iconsWar, kind)[0]!);
    this.#calm = textures.tag(ui.edge, 'calm')[0]!;
    this.#alarm = clipOf(textures, ui.edge, 'alarm');
    this.#marks = ([-1, 1] as const).map((side): Mark => {
      const root = this.view.addChild(new Container({ visible: false }));
      const board = root.addChild(new Sprite(this.#calm));
      // Only the board is mirrored, not the picture and the number on it.
      board.scale.x = -side;
      const icon = root.addChild(new Sprite());
      icon.anchor.set(0.5);
      icon.position.set(-side * RECESS, -1);
      const number = root.addChild(new Sprite());
      number.anchor.set(0.5);
      return { side, root, board, icon, number, shown: 0, terrible: false, x: 0, y: 0 };
    });
  }

  update(ms: number, clock: number, threats: readonly Threat[], camera: Camera, calm: boolean): void {
    const { zoom, left, right, width, groundY } = camera;
    this.#zoom = zoom;
    for (const mark of this.#marks) {
      const { side, root } = mark;
      const { count, worst } = beyond(threats, side, side < 0 ? left : right);
      if (count > 0) {
        mark.icon.texture = this.#icons[FOE_KIND.indexOf(worst)]!;
        mark.number.texture = this.#words.write(String(count));
        // On whole pixels, however wide the number is.
        mark.number.position.set(-side * FREE - (mark.number.width % 2) / 2, -1.5);
        mark.terrible = TERRIBLE.includes(worst);
      }
      mark.board.texture = mark.terrible ? frameAt(this.#alarm, calm ? 0 : clock) : this.#calm;
      mark.shown = approach(mark.shown, count > 0 ? 1 : 0, ms / APPEARS_MS);
      root.visible = mark.shown > 0;
      if (!root.visible) continue;
      // Nudges towards those who are coming.
      const nudge = calm ? 0 : Math.max(0, Math.round(Math.sin(clock * 0.006) * 2));
      const inset = Math.round(INSET - nudge - ui.edge.w * (1 - mark.shown)) * zoom;
      mark.x = side < 0 ? inset : width - inset;
      mark.y = groundY - HEIGHT * zoom;
      root.position.set(mark.x, mark.y);
      root.scale.set(zoom);
    }
  }

  /** The side whose board is at this point of the canvas, in device pixels. */
  at(x: number, y: number): Side | null {
    const zoom = this.#zoom;
    const hit = this.#marks.find((mark) => {
      const inward = ((x - mark.x) * -mark.side) / zoom;
      const near = inward > -GRASP && inward < ui.edge.w + GRASP;
      return mark.shown === 1 && near && Math.abs(y - mark.y) < (ui.edge.h / 2 + GRASP) * zoom;
    });
    return hit?.side ?? null;
  }
}
