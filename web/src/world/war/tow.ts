import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { wayside } from '../../assets/manifest';
import type { TextureStore } from '../scene';

/** The old one in the picture of the sled, down to the hem, and where he sits once it is turned around. */
const OLD_ONE = new Rectangle(1, 28, 17, 14);
const SEAT = { x: 6, y: -18 } as const;
/** Where the rope is tied: at the front of the turned sled, and at the belly of the beast, from its centre. */
const SLED = { x: 19, y: -9 } as const;
const BELLY = { x: 34, y: -74 } as const;
const THREADS = 72;
const SAGS = 7;
const ROPE = 0x64473f;

/** The sled that we pull now, with the old one on it, who looks back the way he came. */
export class Tow {
  readonly #threads: readonly Sprite[];
  readonly #rider: Sprite;

  constructor(textures: TextureStore, box: Container) {
    const { source, frame } = textures.one(wayside.sled);
    const { x, y, width, height } = OLD_ONE;
    const cut = new Rectangle(frame.x + x, frame.y + y, width, height);
    this.#rider = box.addChild(new Sprite(new Texture({ source, frame: cut })));
    this.#rider.anchor.set(0.5, 1);
    this.#threads = Array.from({ length: THREADS }, () =>
      box.addChild(new Sprite({ texture: Texture.WHITE, tint: ROPE, width: 1, height: 1 })),
    );
  }

  /** `beast`: units from the sled to the middle of the beast. `rides`: he sits there. `tied`: it comes along right now. */
  update(beast: number, rides: boolean, tied: boolean, jolts: number): void {
    this.#rider.visible = rides;
    this.#rider.position.set(SEAT.x, SEAT.y - jolts);
    const [across, up] = [beast + BELLY.x - SLED.x, BELLY.y - SLED.y];
    this.#threads.forEach((thread, i) => {
      const part = i / (THREADS - 1);
      thread.visible = tied;
      const sag = SAGS * Math.sin(Math.PI * part);
      thread.position.set(Math.round(SLED.x + across * part), Math.round(SLED.y + up * part + sag));
    });
  }
}
