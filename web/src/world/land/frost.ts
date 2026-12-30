import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { landExtras } from '../../assets/manifest';
import type { Camera } from '../camera';
import type { TextureStore } from '../scene';

const FRAME_MS = 260;
const ROLL_DISTANCE = 178;

/**
 * The wall of icy fog that rolls in from behind. Behind the beast it stands
 * in tiers that rise far above the town, each a little further back, slower
 * and paler. Before the beast lies a thinner bank, so that it is swallowed
 * from both sides.
 */
const TIERS = [
  { before: false, back: 250, up: 236, share: 0.55, rolls: 5, edge: 0.62, deep: 0.62, phase: 3 },
  { before: false, back: 120, up: 118, share: 0.75, rolls: 6, edge: 0.82, deep: 0.82, phase: 1 },
  { before: false, back: 0, up: 4, share: 1, rolls: 7, edge: 1, deep: 1, phase: 0 },
  // Before the beast only the front is thick, or the town would vanish in it.
  { before: true, back: 46, up: -14, share: 1.1, rolls: 1, edge: 0.7, deep: 0.42, phase: 2 },
] as const;

export class Frost {
  readonly behind = new Container();
  readonly before = new Container();
  readonly #tiers;
  readonly #frames: readonly Texture[];

  constructor(textures: TextureStore) {
    this.#frames = textures.tag(landExtras.frost, 'roll');
    // Left of the picture the fog is solid: its first column goes on to the edge of the screen.
    const first = this.#frames[0]!;
    const column = new Texture({
      source: first.source,
      frame: new Rectangle(first.frame.x, first.frame.y, 1, first.frame.height),
    });
    this.#tiers = TIERS.map((tier) => {
      const box = new Container();
      const rest = new Sprite(column);
      rest.anchor.set(1, 1);
      rest.alpha = tier.deep;
      const rolls = Array.from({ length: tier.rolls }, () => new Sprite(first));
      for (const roll of rolls) roll.alpha = tier.edge;
      box.addChild(rest, ...rolls);
      (tier.before ? this.before : this.behind).addChild(box);
      return { ...tier, box, rest, rolls };
    });
  }

  /** `edge`: units from the beast's centre to the front of the frost. `veil`: how much of it there is before the beast, 0..1. */
  update(edge: number, clock: number, camera: Camera, veil: number): void {
    this.before.alpha = veil;
    const { zoom } = camera;
    const left = -camera.homeX / zoom;
    for (const { box, back, up, share, phase, rest, rolls } of this.#tiers) {
      const x = Math.round((edge - back - camera.x * share) * zoom) / zoom;
      box.visible = x > left;
      if (!box.visible) continue;
      box.scale.set(zoom);
      box.position.set(camera.homeX, camera.homeY - up * zoom + camera.sink(share, share));
      rest.x = x - landExtras.frost.w;
      rest.scale.set(Math.max(0, rest.x - left + 10), 1);
      for (let i = 0; i < rolls.length; i++) {
        const roll = rolls[i]!;
        roll.position.set(x - i * ROLL_DISTANCE, (i % 2) * 7);
        roll.visible = roll.x > left;
        roll.texture = this.#frames[Math.floor(clock / FRAME_MS + phase + i * 1.5) % this.#frames.length]!;
      }
    }
  }
}
