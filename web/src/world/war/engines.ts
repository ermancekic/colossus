import type { Texture } from 'pixi.js';
import type { Building } from '../life/building';
import { frameAt } from '../life/clips';

/** Fill of a ballista that is wound up, or of a kettle whose pitch is hot. */
const FULL = 1000;

interface Engine {
  fill: number;
  /** Milliseconds since it shot or was poured out. */
  since: number;
  seen: number;
}

/** What ballistas and kettles show, from how far they are wound up or heated. */
export class Engines {
  readonly #engines = new Map<number, Engine>();
  /** Whom a ballista would shoot at, from the beast's centre. `null` while there is nobody in sight. */
  target: number | null = null;

  picture(building: Building, fill: number, clock: number, step: number): Texture {
    let engine = this.#engines.get(building.id);
    if (!engine) {
      engine = { fill, since: Infinity, seen: 0 };
      this.#engines.set(building.id, engine);
    }
    // Only a shot or a pour empties it at once.
    engine.since = fill < engine.fill - FULL / 2 ? 0 : engine.since + step;
    engine.fill = fill;
    return building.kind === 'kettle' ? this.#kettle(building, engine, clock) : this.#ballista(building, engine, clock);
  }

  #ballista(building: Building, { fill, since }: Engine, clock: number): Texture {
    const shoot = building.clip('shoot');
    if (since < shoot.length) return frameAt(shoot, since);
    // It stands on a turntable.
    if (this.target !== null) building.facing = this.target < building.root.x ? -1 : 1;
    if (fill >= FULL) return this.target !== null ? frameAt(building.clip('aim'), clock) : building.still('ready');
    const { frames } = building.clip('load');
    return frames[Math.min(frames.length - 1, Math.floor((fill / FULL) * frames.length))]!;
  }

  #kettle(building: Building, { since }: Engine, clock: number): Texture {
    const pour = building.clip('pour');
    return since < pour.length ? frameAt(pour, since) : frameAt(building.clip('boil'), clock + building.id * 90);
  }
}
