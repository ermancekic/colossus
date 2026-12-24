import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import type { TextureStore } from '../scene';

const FRAME_MS = 260;

/**
 * The wall of icy fog that rolls in from behind: one bank behind the beast and
 * a thinner one before it, so that it is swallowed from both sides.
 */
export class Frost {
  readonly behind = new Container();
  readonly before = new Container();
  readonly #banks;
  readonly #height: number;

  constructor(textures: TextureStore) {
    const frames = textures.tag(landExtras.frost, 'roll');
    this.#height = landExtras.frost.h;
    // Left of the picture the fog is solid: its first column goes on to the edge of the screen.
    const first = frames[0]!;
    const column = new Texture({
      source: first.source,
      frame: new Rectangle(first.frame.x, first.frame.y, 1, first.frame.height),
    });
    this.#banks = [
      { layer: this.behind, offset: 0, y: -4, alpha: 1, phase: 0 },
      { layer: this.before, offset: -46, y: 14, alpha: 0.72, phase: 2 },
    ].map((bank) => {
      const edge = new Sprite(first);
      const rest = new Sprite(column);
      rest.anchor.set(1, 1);
      bank.layer.addChild(rest, edge);
      bank.layer.alpha = bank.alpha;
      edge.y = rest.y = bank.y;
      return { ...bank, edge, rest, frames };
    });
  }

  fit(camera: Camera): void {
    for (const { layer } of this.#banks) {
      layer.position.set(camera.centerX, camera.groundY);
      layer.scale.set(camera.zoom);
    }
  }

  /** `edge`: units from the beast's centre to the front of the frost. */
  update(edge: number, clock: number, camera: Camera): void {
    for (const bank of this.#banks) {
      const x = Math.round((edge + bank.offset) * camera.zoom) / camera.zoom;
      bank.layer.visible = x > camera.left;
      if (!bank.layer.visible) continue;
      bank.edge.x = x;
      bank.edge.texture = bank.frames[Math.floor(clock / FRAME_MS + bank.phase) % bank.frames.length]!;
      bank.rest.x = x - bank.edge.texture.frame.width;
      bank.rest.scale.set(Math.max(0, bank.rest.x - camera.left + 10), 1);
    }
  }

  /** Units above the walking line up to which the fog reaches. */
  get height(): number {
    return this.#height;
  }
}
