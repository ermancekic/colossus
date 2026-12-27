import { Sprite, type Texture } from 'pixi.js';
import { fx } from '../../assets/manifest';
import { Head, RESIDENTSLOT_STRIDE, ResidentSlot } from '../../generated/layout';
import { CAP_STAGE, DOING, PLACE } from '../../generated/types';
import { smoothstep } from '../math';
import type { Moment, Scene } from '../scene';
import type { Building } from './building';
import { CAPS } from './building-points';
import type { People } from './people';
import type { Town } from './town';

const [SPROUT, RIPE, RED] = (['sprout', 'ripe', 'red'] as const).map((stage) => CAP_STAGE.indexOf(stage)) as [
  number,
  number,
  number,
];
const WAVES = DOING.indexOf('wave');
const GROUND = PLACE.indexOf('ground');
/** Milliseconds one frame is shown: of a cap that is ripe, of one that trembles, and of the cloud. */
const RIPE_MS = 520;
const RED_MS = 130;
const BURST_MS = 200;
/** What caps and whoever is in bloom give of light by night. */
const CAP_LIGHT = { up: 6, radius: 15, color: 0xffc46a, red: 0xff7a6a } as const;
const BLOOM_LIGHT = { up: 10, radius: 13, color: 0xf3b6d8 } as const;
/** The lamp that goes on behind whoever stays: beside them, and how fast. */
const LAMP = { x: -9, y: 15, radius: 30, color: 0xffd58a, ms: 900 } as const;
/** While the edge calls, lamps go on between the stems: so far apart, in units, and so high. */
const CALLS = { apart: 74, reach: 460, up: 22, radius: 26, color: 0xffe0a8, ms: 1400 } as const;

/** How far a cap reaches from its foot, for the mouse. */
const REACH = { x: 10, y: 17 } as const;

interface View {
  readonly sprite: Sprite;
  /** When the cloud began: 0 as long as it grows, `NaN` until it is painted for the first time. */
  burst: number;
}

/** What the Sporewood does to us: caps on our roofs, lights on those who are in bloom, and lamps for those who stay. */
export class Grove {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #people: People;
  readonly #art: Record<'sprout' | 'grown' | 'ripe' | 'red' | 'burst', readonly Texture[]>;
  /** By building. */
  readonly #caps = new Map<number, View>();
  /** Since when somebody who stays waves, by resident. */
  readonly #lamps = new Map<number, number>();
  /** How far the lamps at the edge have come up, 0..1. */
  #calls = 0;

  constructor(scene: Scene, parts: { town: Town; people: People }) {
    this.#scene = scene;
    this.#town = parts.town;
    this.#people = parts.people;
    const tag = (name: 'sprout' | 'grown' | 'ripe' | 'red' | 'burst') => scene.textures.tag(fx.cap, name);
    this.#art = { sprout: tag('sprout'), grown: tag('grown'), ripe: tag('ripe'), red: tag('red'), burst: tag('burst') };
  }

  /** The cap on this roof has burst, and the last that is seen of it is its smile. */
  burst(building: number): void {
    const view = this.#caps.get(building);
    if (view) view.burst = NaN;
  }

  /** The cap at a point of the picture. */
  at(x: number, y: number): { readonly building: number; readonly shape: Sprite } | null {
    for (const building of this.#town.all()) {
      const view = this.#caps.get(building.id);
      const spot = CAPS[building.kind]?.[building.grade > 0 ? 1 : 0];
      if (!view || !spot || view.burst || building.cap === 0) continue;
      const [left, foot] = [building.x(spot), building.y(spot)];
      if (Math.abs(x - left) <= REACH.x && y <= foot + 1 && y >= foot - REACH.y)
        return { building: building.id, shape: view.sprite };
    }
    return null;
  }

  update(moment: Moment, step: number): void {
    this.#grow(moment);
    this.#glow(moment);
    this.#call(moment, step);
  }

  destroy(): void {
    for (const id of this.#caps.keys()) this.#take(id);
  }

  #grow({ clock }: Moment): void {
    const { calm, hours, lamps, back } = this.#scene;
    for (const building of this.#town.all()) {
      const { id, cap, root } = building;
      const spot = CAPS[building.kind]?.[building.grade > 0 ? 1 : 0];
      let view = this.#caps.get(id);
      if (view && Number.isNaN(view.burst)) view.burst = clock;
      if (!spot || (cap === 0 && !view?.burst)) {
        if (view) this.#take(id);
        continue;
      }
      if (!view || view.sprite.destroyed) {
        view = { sprite: new Sprite({ label: 'cap' }), burst: 0 };
        view.sprite.anchor.set(12 / 24, 17 / 18);
        this.#caps.set(id, view);
      }
      const texture = this.#pictureOf(view, building, clock);
      if (!texture) {
        this.#take(id);
        continue;
      }
      // On the house itself, so that it sways and shakes along with it.
      if (view.sprite.parent !== root) root.addChild(view.sprite);
      view.sprite.texture = texture;
      const stage = Math.floor(cap / 1000);
      const shivers = stage === RED && !view.burst && !calm ? Math.floor(clock / RED_MS + id) % 2 : 0;
      view.sprite.position.set(spot.x - building.width / 2 + shivers, spot.y - building.height);
      if (hours.dark > 0 && stage >= RIPE && !view.burst)
        lamps.shine(
          building.x(spot) + back.thrust,
          building.y(spot) - CAP_LIGHT.up,
          CAP_LIGHT.radius,
          stage === RED ? CAP_LIGHT.red : CAP_LIGHT.color,
          0.55 * hours.dark,
        );
    }
  }

  #pictureOf(view: View, { id, cap }: Building, clock: number): Texture | null {
    const { sprout, grown, ripe, red, burst } = this.#art;
    if (view.burst) return burst[Math.floor((clock - view.burst) / BURST_MS)] ?? null;
    const [stage, part] = [Math.floor(cap / 1000), cap % 1000];
    const turn = (frames: readonly Texture[], ms: number) =>
      frames[this.#scene.calm ? 0 : Math.floor(clock / ms + id) % frames.length]!;
    if (stage === SPROUT) return part < 500 ? sprout[0]! : grown[0]!;
    return stage === RIPE ? turn(ripe, RIPE_MS) : turn(red, RED_MS * 2);
  }

  #glow({ frame: { current }, clock }: Moment): void {
    const { hours, lamps, back } = this.#scene;
    const at = current[Head.ResidentsAt]!;
    const count = current[Head.ResidentsLen]!;
    for (let i = 0; i < count; i++) {
      const row = at + i * RESIDENTSLOT_STRIDE;
      const bloom = current[row + ResidentSlot.Bloom]!;
      const id = current[row + ResidentSlot.Id]!;
      const person = bloom > 0 ? this.#people.get(id) : undefined;
      if (!person?.shown) continue;
      const ground = current[row + ResidentSlot.Place] === GROUND;
      const x = person.x + (ground ? 0 : back.thrust);
      lamps.shine(
        x,
        person.y - BLOOM_LIGHT.up,
        BLOOM_LIGHT.radius,
        BLOOM_LIGHT.color,
        (0.6 * hours.dark * bloom) / 1000,
      );
      // Whoever stays turns around once more, and somebody lights a lamp behind them.
      if (!ground || current[row + ResidentSlot.Doing] !== WAVES) continue;
      const since = this.#lamps.get(id) ?? clock;
      this.#lamps.set(id, since);
      const lit = smoothstep(0, LAMP.ms, clock - since);
      this.#scene.lamps.shine(x + LAMP.x, person.y - LAMP.y, LAMP.radius, LAMP.color, lit);
    }
  }

  /** Lamps between the stems, one after the other, for as long as the wood calls. */
  #call({ frame: { current }, beastX, clock }: Moment, step: number): void {
    const calls = current[Head.EdgeCalls]! > 0;
    this.#calls = Math.min(1, Math.max(0, this.#calls + (calls ? step : -step) / CALLS.ms));
    if (this.#calls === 0) return;
    const first = Math.ceil((beastX - CALLS.reach) / CALLS.apart);
    for (let i = first; i * CALLS.apart < beastX + CALLS.reach; i++) {
      const up = CALLS.up + ((((i * 37) % 11) + 11) % 11);
      const flicker = this.#scene.calm ? 1 : 0.85 + 0.15 * Math.sin(clock * 0.004 + i * 2.1);
      this.#scene.lamps.shine(i * CALLS.apart - beastX, -up, CALLS.radius, CALLS.color, 0.8 * flicker * this.#calls);
    }
  }

  #take(id: number): void {
    const view = this.#caps.get(id);
    if (view && !view.sprite.destroyed) view.sprite.destroy();
    this.#caps.delete(id);
  }
}
