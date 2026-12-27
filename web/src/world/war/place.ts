import { PLACE, type Place } from '../../generated/types';
import { mix } from '../life/rows';
import type { Town } from '../life/town';
import type { Moment, Scene } from '../scene';

/** Every table of the war names a place the same way. */
interface PlaceSlots {
  readonly Place: number;
  readonly X: number;
  readonly H: number;
}

export interface Spot {
  /** From the beast's centre and the walking line, y down. */
  x: number;
  y: number;
}

/** Where something is right now, between two ticks. */
export class Places {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #from: Spot = { x: 0, y: 0 };

  constructor(scene: Scene, town: Town) {
    this.#scene = scene;
    this.#town = town;
  }

  /** `before`: the same row one tick ago, -1 if there was none. */
  find({ frame, beastX }: Moment, row: number, before: number, slots: PlaceSlots, out: Spot): Place {
    const { current, previous, alpha } = frame;
    const place = this.#read(current, row, slots, beastX, out);
    if (before >= 0) {
      const from = this.#from;
      this.#read(previous, before, slots, beastX, from);
      out.x = mix(from.x, out.x, alpha);
      out.y = mix(from.y, out.y, alpha);
    }
    return place;
  }

  #read(buffer: Int32Array, row: number, slots: PlaceSlots, beastX: number, out: Spot): Place {
    const { back } = this.#scene;
    const place = PLACE[buffer[row + slots.Place]!]!;
    const x = buffer[row + slots.X]! / 1000;
    const height = buffer[row + slots.H]! / 1000;
    out.x = x;
    switch (place) {
      case 'deck':
        out.x = x + this.#town.deckShift;
        out.y = this.#town.floor(x);
        break;
      case 'ladder':
        out.y = mix(back.surface(x), this.#town.floor(x), height);
        break;
      case 'rope':
        out.y = back.surface(x) * height;
        break;
      case 'ground':
        out.x = x - beastX;
        out.y = -this.#scene.water.surface(out.x);
        break;
      case 'air':
        out.x = x - beastX;
        out.y = -height;
        break;
      default:
        out.y = back.surface(x);
    }
    return place;
  }
}
