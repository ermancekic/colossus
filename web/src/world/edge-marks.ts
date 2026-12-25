/**
 * Whoever means harm but is still outside the picture gets a wooden token at
 * the edge it will come from: the worst of them and how many there are.
 */
import { Container, Sprite, type Texture } from 'pixi.js';
import { ui, uiWar } from '../assets/manifest';
import { FOE_KIND, type FoeKind } from '../generated/types';
import type { Camera } from './camera';
import { approach } from './math';
import type { TextureStore } from './scene';
import type { Threat } from './watch';
import { Words } from './words';

/** The worst first: it stands for all of them. */
const MENACE: readonly FoeKind[] = ['wyrm', 'troll', 'cart', 'butcher', 'reaver', 'archer', 'crow', 'hound'];
/** Whoever is this close to the edge already counts as seen. */
const SEEN = 5;
const APPEARS_MS = 240;
/** Distance to the edge of the picture and height above the walking line, in units. */
const INSET = 17;
const HEIGHT = 34;
/** Half the size of what can be clicked. */
const GRASP = 16;

export type Side = -1 | 1;

interface Mark {
  readonly side: Side;
  readonly root: Container;
  readonly icon: Sprite;
  readonly number: Sprite;
  shown: number;
  /** Device pixels. */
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
  readonly #words = new Words();
  readonly #marks: readonly Mark[];
  #zoom = 1;

  constructor(textures: TextureStore) {
    this.#icons = FOE_KIND.map((kind) => textures.tag(uiWar.iconsWar, kind)[0]!);
    this.#marks = ([-1, 1] as const).map((side): Mark => {
      const root = this.view.addChild(new Container({ visible: false }));
      root.addChild(new Sprite(textures.tag(ui.medal, 'marked')[0]!));
      const icon = root.addChild(new Sprite());
      icon.anchor.set(0.5);
      const number = root.addChild(new Sprite());
      number.anchor.set(0.5, 0);
      number.position.set(9, 1);
      return { side, root, icon, number, shown: 0, x: 0, y: 0 };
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
      }
      mark.shown = approach(mark.shown, count > 0 ? 1 : 0, ms / APPEARS_MS);
      root.visible = mark.shown > 0;
      if (!root.visible) continue;
      // Nudges towards those who are coming.
      const nudge = calm ? 0 : Math.max(0, Math.round(Math.sin(clock * 0.006) * 2));
      const inset = Math.round(INSET * mark.shown - nudge - GRASP * (1 - mark.shown)) * zoom;
      mark.x = side < 0 ? inset : width - inset;
      mark.y = groundY - HEIGHT * zoom;
      root.position.set(mark.x, mark.y);
      root.scale.set(zoom);
    }
  }

  /** The side whose token is at this point of the canvas, in device pixels. */
  at(x: number, y: number): Side | null {
    const reach = GRASP * this.#zoom;
    const hit = this.#marks.find(
      (mark) => mark.shown === 1 && Math.abs(x - mark.x) < reach && Math.abs(y - mark.y) < reach,
    );
    return hit?.side ?? null;
  }
}
