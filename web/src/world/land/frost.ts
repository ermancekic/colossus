import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import type { TextureStore } from '../scene';

const FRAME_MS = 260;
/** Rolls of fog one behind the other, enough to fill the widest screen. */
const ROLLS = 6;
const ROLL_DISTANCE = 178;

/**
 * The wall of icy fog that rolls in from behind: one bank behind the beast and
 * a thinner one before it, so that it is swallowed from both sides.
 */
export class Frost {
  readonly behind = new Container();
  readonly before = new Container();
  readonly #banks;

  constructor(textures: TextureStore) {
    const frames = textures.tag(landExtras.frost, 'roll');
    // Left of the picture the fog is solid: its first column goes on to the edge of the screen.
    const first = frames[0]!;
    const column = new Texture({
      source: first.source,
      frame: new Rectangle(first.frame.x, first.frame.y, 1, first.frame.height),
    });
    this.#banks = [
      { layer: this.behind, offset: 0, y: -4, count: ROLLS, edge: 1, deep: 1, phase: 0 },
      // Before the beast only the front is thick, or the town would vanish in it.
      { layer: this.before, offset: -46, y: 14, count: 1, edge: 0.7, deep: 0.42, phase: 2 },
    ].map((bank) => {
      const rest = new Sprite(column);
      rest.anchor.set(1, 1);
      rest.y = bank.y;
      rest.alpha = bank.deep;
      const rolls = Array.from({ length: bank.count }, () => new Sprite(first));
      for (const roll of rolls) roll.alpha = bank.edge;
      bank.layer.addChild(rest, ...rolls);
      return { ...bank, rest, rolls, frames };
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
    for (const { layer, offset, y, phase, rest, rolls, frames } of this.#banks) {
      const x = Math.round((edge + offset) * camera.zoom) / camera.zoom;
      layer.visible = x > camera.left;
      if (!layer.visible) continue;
      rest.x = x - landExtras.frost.w;
      rest.scale.set(Math.max(0, rest.x - camera.left + 10), 1);
      rolls.forEach((roll, i) => {
        roll.position.set(x - i * ROLL_DISTANCE, y + (i % 2) * 7);
        roll.visible = roll.x > camera.left;
        roll.texture = frames[Math.floor(clock / FRAME_MS + phase + i * 1.5) % frames.length]!;
      });
    }
  }
}
