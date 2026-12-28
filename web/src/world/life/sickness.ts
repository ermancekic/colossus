import { Sprite, type Texture } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { Head, RESIDENTSLOT_STRIDE, ResidentSlot } from '../../generated/layout';
import { DOING } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import { RAG } from './building';
import { RAGS } from './building-points';
import type { Effects } from './effects';
import type { People } from './people';
import { between } from './rows';
import type { Town } from './town';

const COUGHS = DOING.indexOf('cough');
/** Height of a mouth above the feet, of somebody who ducks and of somebody who lies there. */
const MOUTH = { ducked: 8, lying: 3 } as const;
/** Milliseconds until somebody coughs again: within one fit, and otherwise. */
const AGAIN_MS = { fit: [360, 520], quiet: [2600, 5200] } as const;
/** One frame of the rag in the wind. */
const FLUTTER_MS = 230;
/** The candle at the door by night: below the upper edge of the rag, and how far it shines. */
const CANDLE = { x: 7, y: 11, radius: 26, color: 0xffc46a } as const;

/** What the Gray Fever does: clouds before mouths, the yellow rag over a door and a candle below it. */
export class Sickness {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #people: People;
  readonly #effects: Effects;
  readonly #flutter: readonly Texture[];
  /** By building. */
  readonly #rags = new Map<number, Sprite>();
  /** Milliseconds until the next cough, by resident. */
  readonly #due = new Map<number, number>();

  constructor(scene: Scene, parts: { town: Town; people: People; effects: Effects }) {
    this.#scene = scene;
    this.#town = parts.town;
    this.#people = parts.people;
    this.#effects = parts.effects;
    this.#flutter = scene.textures.tag(fx.rag, 'hang');
  }

  update(moment: Moment, step: number): void {
    this.#cough(moment, step);
    this.#hang(moment);
  }

  destroy(): void {
    for (const [id, rag] of this.#rags) this.#take(id, rag);
  }

  #cough({ frame: { current } }: Moment, step: number): void {
    const at = current[Head.ResidentsAt]!;
    const count = current[Head.ResidentsLen]!;
    for (let i = 0; i < count; i++) {
      const row = at + i * RESIDENTSLOT_STRIDE;
      if (!current[row + ResidentSlot.Ill]) continue;
      const id = current[row + ResidentSlot.Id]!;
      const person = this.#people.get(id);
      if (!person?.shown) continue;
      const fit = current[row + ResidentSlot.Doing] === COUGHS;
      // Whoever begins to cough does not wait for the end of a quiet moment.
      const left =
        Math.min(this.#due.get(id) ?? between(0, AGAIN_MS.quiet[1]), fit ? AGAIN_MS.fit[1] : Infinity) - step;
      if (left > 0) {
        this.#due.set(id, left);
        continue;
      }
      const [least, most] = fit ? AGAIN_MS.fit : AGAIN_MS.quiet;
      this.#due.set(id, between(least, most));
      const up = person.doing === 'down' ? MOUTH.lying : MOUTH.ducked;
      this.#scene.sound('town/cough', person.x, { gain: fit ? 1 : 0.6 });
      this.#effects.cough(person.x + 5 * person.direction, person.y - up, person.direction);
    }
  }

  #hang({ clock }: Moment): void {
    const { calm, hours, lamps, back } = this.#scene;
    for (const building of this.#town.all()) {
      const { id, kind, grade, flags, root, finished } = building;
      const spots = RAGS[kind];
      let rag = this.#rags.get(id);
      if (!spots || !finished || !(flags & RAG)) {
        if (rag) this.#take(id, rag);
        continue;
      }
      if (!rag || rag.destroyed) {
        rag = new Sprite();
        rag.anchor.set(0.5, 0);
        this.#rags.set(id, rag);
      }
      // On the house itself, so that it sways and shakes along with it.
      if (rag.parent !== root) root.addChild(rag);
      const spot = spots[grade > 0 ? 1 : 0];
      rag.texture = this.#flutter[calm ? 0 : Math.floor(clock / FLUTTER_MS + id) % this.#flutter.length]!;
      rag.position.set(spot.x - building.width / 2, spot.y - building.height);
      if (hours.dark <= 0) continue;
      const flicker = calm ? 1 : 0.86 + 0.08 * Math.sin(clock * 0.011 + id) + 0.06 * Math.sin(clock * 0.0043);
      const [x, y] = [building.x(spot) + CANDLE.x, building.y(spot) + CANDLE.y];
      lamps.shine(x + back.thrust, y, CANDLE.radius, CANDLE.color, flicker * Math.min(1, hours.dark * 4));
    }
  }

  #take(id: number, rag: Sprite): void {
    if (!rag.destroyed) rag.destroy();
    this.#rags.delete(id);
  }
}
