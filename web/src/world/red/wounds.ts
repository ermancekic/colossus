import { Container, Sprite } from 'pixi.js';
import { red } from '../../assets/manifest';
import { Head } from '../../generated/layout';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { approach } from '../math';
import { between } from '../life/rows';
import type { Moment, Scene } from '../scene';
import type { Blood } from './blood';

/** Where the six places lie on the flank, clear of the blanket: units from the beast's centre and below its back. */
const PLACES = [
  { x: -136, y: 27 },
  { x: -103, y: 38 },
  { x: -69, y: 24 },
  { x: 47, y: 30 },
  { x: 81, y: 40 },
  { x: 113, y: 26 },
] as const;

/** A cut opens at a stroke, and closes over some time. */
const OPENS_MS = 160;
const CLOSES_MS = 5000;
/** The stitches come out after a while and leave a bald seam. */
const STITCHES_MS = 90_000;
/** For so long a fresh wound spurts with every beat of the heart. */
const SPURTS_MS = 9000;
const HEARTBEAT_MS = 820;
const DRIP_MS = 420;
/** Units between two marks of the trail that one wound leaves on the path. */
const TRAIL = 19;
/** Height of the cut in its picture, below the anchor, and of the locks the blood drips from. */
const CUT = 8;
const TIP = 38;

interface Wound {
  readonly x: number;
  readonly y: number;
  readonly open: Sprite;
  readonly closed: Sprite;
  /** Milliseconds since it was cut, and since it closed. `Infinity` if nobody saw that. */
  bleeding: number;
  healing: number;
  untilDrip: number;
  /** World position of its last mark on the path. */
  marked: number;
}

/** The cuts in the flank: they bleed, drip on the path, close and stay as scars. */
export class Wounds {
  readonly #scene: Scene;
  readonly #blood: Blood;
  readonly #box = new Container();
  readonly #fresh: Clip;
  readonly #scar: Clip;
  readonly #wounds: readonly Wound[];
  #seen = false;

  constructor(scene: Scene, blood: Blood) {
    this.#scene = scene;
    this.#blood = blood;
    this.#fresh = clipOf(scene.textures, red.wound, 'fresh');
    this.#scar = clipOf(scene.textures, red.wound, 'scar');
    // Behind the houses, in front of the fur of the flank.
    scene.layers.town.addChildAt(this.#box, 0);
    const sprite = (clip: Clip) => {
      const cut = this.#box.addChild(new Sprite({ texture: clip.frames[0]!, visible: false, alpha: 0 }));
      cut.anchor.copyFrom(clip.frames[0]!.defaultAnchor!);
      return cut;
    };
    this.#wounds = PLACES.map(({ x, y }) => ({
      x,
      y,
      closed: sprite(this.#scar),
      open: sprite(this.#fresh),
      bleeding: Infinity,
      healing: Infinity,
      untilDrip: 0,
      marked: -Infinity,
    }));
  }

  /** Where the cut is right now, in the space of the town. */
  at(place: number, out: { x: number; y: number }): void {
    const { x, y } = PLACES[place]!;
    out.x = x;
    out.y = this.#scene.back.surface(x) + y + CUT;
  }

  /** `spared`: this place does not show its new cut yet, because the knife is still on its way. */
  update({ frame: { current }, clock, beastX }: Moment, step: number, spared: number): void {
    this.#wounds.forEach((wound, i) => {
      const bleeds = (current[Head.Wounds]! & (1 << i)) !== 0 && i !== spared;
      const scarred = (current[Head.Scars]! & (1 << i)) !== 0;
      const { open, closed } = wound;
      // What a loaded journey brings along is there at once.
      open.alpha = approach(open.alpha, bleeds ? 1 : 0, this.#seen ? step / (bleeds ? OPENS_MS : CLOSES_MS) : 1);
      closed.alpha = approach(closed.alpha, scarred ? 1 : 0, this.#seen ? step / CLOSES_MS : 1);
      open.visible = open.alpha > 0;
      closed.visible = closed.alpha > 0;
      if (!open.visible && !closed.visible) return;

      const y = this.#scene.back.surface(wound.x) + wound.y;
      wound.bleeding = bleeds ? wound.bleeding + step : 0;
      wound.healing = scarred ? wound.healing + step : 0;
      open.position.set(wound.x, y);
      open.texture = frameAt(this.#fresh, clock + i * 170);
      closed.position.set(wound.x, y);
      closed.texture = this.#scar.frames[wound.healing < STITCHES_MS ? 0 : 1]!;
      if (bleeds && step > 0) this.#bleed(wound, y, beastX, step);
    });
    this.#seen = true;
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #bleed(wound: Wound, y: number, beastX: number, step: number): void {
    const { x } = wound;
    wound.untilDrip -= step;
    if (wound.untilDrip < 0) {
      if (wound.bleeding < SPURTS_MS) {
        wound.untilDrip = HEARTBEAT_MS;
        const force = 1 - wound.bleeding / SPURTS_MS;
        this.#blood.spurt(x + 2, y + CUT, 14, -40 - 50 * force, Math.round(2 + 5 * force));
      } else {
        wound.untilDrip = DRIP_MS * between(0.6, 1.8);
      }
      this.#blood.drip(x + between(-9, 9), y + TIP);
    }
    const passed = beastX + x - wound.marked;
    if (passed < TRAIL) return;
    // The first marks lie under the beast, the trail grows behind it.
    wound.marked = beastX + x + between(-12, 12);
    this.#blood.pool(x + between(-6, 6), between(1, 7), Math.random() < 0.45 ? 'small' : 'drops');
  }
}
