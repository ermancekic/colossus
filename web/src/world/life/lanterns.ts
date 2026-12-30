import { Container, Sprite, type Texture } from 'pixi.js';
import { city } from '../../assets/manifest';
import { Head, RESIDENTSLOT_STRIDE, ResidentSlot, WaysideSlot } from '../../generated/layout';
import { ENCOUNTER, WAYSIDE_STATE, type Place } from '../../generated/types';
import { approach, lerp, mixColor } from '../math';
import type { Moment, Point, Scene } from '../scene';
import type { Building } from './building';
import { LAMP_HOOKS, LANTERNS, LIGHTS, type PicturePoint } from './building-points';
import type { Effects } from './effects';
import { along, type Garlands } from './garlands';
import type { People, Person } from './people';
import { Flame } from './pulse';
import { scatter } from './rows';
import type { Town } from './town';

const FLAME = 0xffc46a;
const RADIUS = 34;
const WHITE = 0xffffff;
/** The glass of a large lantern that nobody has lit. */
const COLD_GLASS = 0x5f5468;
/** How dark it is when the first and when the last of them is lit, 0..1. */
const TURNS = [0.08, 0.94] as const;
/** So long the lamp of somebody who has died still flickers. */
const DIES_MS = 1700;
/** Two lamps nearer to each other than this would look like one. */
const APART = { x: 8, y: 13 } as const;
/** Parts of the way along a string where they hang. */
const ON_STRING = [0.5, 0.2, 0.8] as const;
/** Where nobody has built enough to hang them up, they stand on the back: units from the middle, and from one to the next. */
const STANDING = { from: 24, every: 13, count: 9 } as const;
/** From the feet to the lamp in the hand, looking to the right. */
const HAND: Point = { x: 6, y: -9 };
/** While everybody sits around it the fire burns higher, for so long, and shines so much further. */
const CIRCLE = { lasts: 24_000, comes: 1200, reach: 0.55 } as const;
/** So long it takes until all of them are out for something very large below us, and as long until they burn again. */
const HUSHES_MS = 2400;
/** What is left of the fire then: its embers. */
const EMBERS = 0.15;
const IT_PASSES = ENCOUNTER.indexOf('it_passes');
const BUSY = WAYSIDE_STATE.indexOf('busy');

/** Something very large passes below us, and we have chosen the first answer: to put out the lamps. */
function areToBeOut({ frame: { current } }: Moment): boolean {
  const row = current[Head.WaysideAt]!;
  const passes = current[Head.WaysideLen]! > 0 && current[row + WaysideSlot.Kind] === IT_PASSES;
  return passes && current[row + WaysideSlot.State] === BUSY && current[row + WaysideSlot.Choice] === 1;
}

const LARGE = 'large';
const AWAY: readonly Place[] = ['rope', 'ground', 'air'];

/** Where one of them can hang. */
interface Spot {
  /** The same as long as the building stands. */
  readonly key: string;
  readonly building: number;
  readonly sprite: Sprite;
  /** Hangs there by day, too. */
  readonly large: boolean;
  /** Those that come first are taken first. */
  readonly rank: number;
  place(): Point;
}

/** One for each of us. */
class Lamp extends Flame {
  spot: Spot | null = null;
  /** In the hand of its owner, who is not on board. */
  readonly carried: Sprite;
  /** How dark it has to be until it is lit. */
  turn = 1;
  /** Milliseconds since its owner has died, -1 as long as they live. */
  dying = -1;

  constructor(
    readonly id: number,
    picture: Texture,
  ) {
    super();
    this.carried = new Sprite({ texture: picture, visible: false });
  }
}

/**
 * The lamps that count us. When the night falls one after the other is lit, from
 * the fire outwards, exactly as many as there are of us. Whoever climbs down takes
 * theirs along, and when somebody dies at night, one of them goes out and stays dark.
 */
export class Lanterns {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #garlands: Garlands;
  readonly #people: People;
  readonly #effects: Effects;
  readonly #onRope = new Container();
  readonly #onGround = new Container();
  readonly #flames: readonly Texture[];
  readonly #out: Texture;
  #spots: Spot[] = [];
  readonly #lamps = new Map<number, Lamp>();
  #layout = -1;
  /** Whoever is there in the first picture has been there before, and their lamps burn already. */
  #fresh = true;
  /** Milliseconds the evening circle still lasts. */
  #circle = 0;
  /** How many of them are put out, 0..1: those furthest from the fire first. */
  #hushed = 0;

  constructor(scene: Scene, parts: { town: Town; garlands: Garlands; people: People; effects: Effects }) {
    this.#scene = scene;
    this.#town = parts.town;
    this.#garlands = parts.garlands;
    this.#people = parts.people;
    this.#effects = parts.effects;
    this.#flames = scene.textures.tag(city.lamp, 'lit');
    this.#out = scene.textures.tag(city.lamp, 'out')[0]!;
    const { aboveTown, front } = scene.layers;
    aboveTown.addChild(this.#onRope);
    front.addChild(this.#onGround);
  }

  update(moment: Moment, step: number): void {
    const changed = this.#count(moment);
    if (this.#layout !== this.#town.layout) this.#hang();
    else if (changed) this.#share();
    const { hours, breath, calm, back } = this.#scene;
    const dusk = Math.min(1, hours.dark * 10);
    this.#hushed = approach(this.#hushed, areToBeOut(moment) ? 1 : 0, step / HUSHES_MS);
    for (const { sprite, large, building, place } of this.#spots) {
      if (!large) sprite.visible = false;
      else {
        const { x, y } = place();
        const swing = calm ? 0 : breath.slows(Math.sin(moment.clock * 0.0021 + building) * 0.8);
        sprite.position.set(x + Math.round(swing - back.lag * 0.12), y);
        sprite.tint = mixColor(WHITE, COLD_GLASS, dusk);
      }
    }
    for (const lamp of this.#lamps.values()) this.#burn(lamp, moment, step, dusk);
    this.#fresh = false;
    this.#circle = Math.max(0, this.#circle - step);
    if (dusk > 0) this.#shineOut(moment, step);
  }

  /** Everybody sits down by the fire, and somebody puts another log on. */
  gather(): void {
    this.#circle = CIRCLE.lasts;
  }

  destroy(): void {
    for (const box of [this.#onRope, this.#onGround]) box.destroy({ children: true });
  }

  /** Who has come and who is gone since the last picture. Tells whether there was anybody. */
  #count({ frame: { current } }: Moment): boolean {
    const at = current[Head.ResidentsAt]!;
    const alive = new Set<number>();
    let changed = false;
    for (let i = 0; i < current[Head.Lamps]!; i++) {
      const id = current[at + i * RESIDENTSLOT_STRIDE + ResidentSlot.Id]!;
      alive.add(id);
      if (this.#lamps.has(id)) continue;
      this.#lamps.set(id, new Lamp(id, this.#out));
      changed = true;
    }
    for (const [id, lamp] of this.#lamps) {
      if (alive.has(id)) continue;
      if (lamp.dying < 0) lamp.dying = 0;
      // Until the morning it hangs there, cold.
      if (this.#scene.hours.dark > 0) continue;
      lamp.carried.destroy();
      this.#lamps.delete(id);
      changed = true;
    }
    return changed;
  }

  /** All places the town has for them right now. */
  #hang(): void {
    this.#layout = this.#town.layout;
    for (const { sprite } of this.#spots) sprite.destroy();
    const standing = [...this.#town.all()].filter(({ finished }) => finished);
    const from = (building: Building, point: PicturePoint) => () => ({ x: building.x(point), y: building.y(point) });
    const spot = (building: number, name: string, rank: number, place: () => Point): Spot => {
      const large = name === LARGE;
      const texture = large ? this.#scene.textures.one(city.lantern) : this.#out;
      const { behind, before } = this.#garlands;
      const sprite = (large ? behind : before).addChild(new Sprite({ texture, visible: large }));
      return { key: `${building} ${name}`, building, sprite, large, rank, place };
    };
    this.#spots = [
      ...standing.flatMap((building) => {
        const hook = LANTERNS[building.kind];
        return hook ? [spot(building.id, LARGE, 0, from(building, hook))] : [];
      }),
      ...this.#garlands.strings.flatMap((string) =>
        ON_STRING.map((part, i) => spot(string.from.id, `string ${i}`, i ? 2 : 1, () => along(string, part))),
      ),
      ...standing.flatMap((building) =>
        (LAMP_HOOKS[building.kind] ?? []).map((hook, i) => spot(building.id, `hook ${i}`, 1 + i, from(building, hook))),
      ),
      ...Array.from({ length: 2 * STANDING.count }, (_, i) => {
        const x = (i % 2 ? -1 : 1) * (STANDING.from + STANDING.every * (i >> 1));
        return spot(0, `back ${i}`, 9, () => ({ x, y: this.#scene.back.surface(x) - city.lamp.h }));
      }),
    ].sort((a, b) => a.rank - b.rank);
    for (const lamp of this.#lamps.values()) {
      lamp.spot = this.#spots.find(({ key }) => key === lamp.spot?.key) ?? null;
    }
    this.#share();
  }

  /** Everybody without a lamp gets the next free place, and all of them their turn. */
  #share(): void {
    const taken = [...this.#lamps.values()].flatMap(({ spot }) => spot ?? []);
    const near = ({ place }: Spot): boolean => {
      const at = place();
      return taken.some((other) => {
        const { x, y } = other.place();
        return Math.abs(x - at.x) < APART.x && Math.abs(y - at.y) < APART.y;
      });
    };
    for (const lamp of this.#lamps.values()) {
      if (lamp.spot) continue;
      const free = this.#spots.filter((spot) => !taken.includes(spot));
      lamp.spot = free.find((spot) => !near(spot)) ?? free[0] ?? null;
      if (lamp.spot) taken.push(lamp.spot);
    }
    const hearth = [...this.#town.all()].find(({ kind }) => kind === 'hearth')?.root.x ?? 0;
    const far = ({ spot, id }: Lamp) => (spot ? Math.abs(spot.place().x - hearth) : 0) + scatter(id);
    const row = [...this.#lamps.values()].sort((a, b) => far(a) - far(b));
    row.forEach((lamp, i) => (lamp.turn = lerp(...TURNS, i / Math.max(1, row.length - 1))));
  }

  /** `dusk`: how far they have been taken out of their chests, 0..1. */
  #burn(lamp: Lamp, { clock }: Moment, step: number, dusk: number): void {
    const { hours, calm, freezing } = this.#scene;
    const { spot, carried, id } = lamp;
    if (lamp.dying >= 0) this.#die(lamp, step);
    else {
      const on = hours.dark > lamp.turn && 1 - this.#hushed > lamp.turn;
      if (this.#fresh) lamp.lit = on ? 1 : 0;
      else if (lamp.burn(on, step)) this.#scene.sound('town/lamp', spot?.place().x);
    }
    const flicker = calm ? 1 : 0.92 + 0.05 * Math.sin(clock * 0.0091 + id * 7) + 0.03 * Math.sin(clock * 0.0037 * id);
    // It flares up when it is lit.
    const glows = lamp.lit * (1 + 0.6 * (1 - lamp.lit)) * flicker;
    const picture = lamp.lit > 0.3 ? this.#flames[Math.floor(clock / 190 + id) % this.#flames.length]! : this.#out;

    const person = lamp.dying < 0 ? this.#people.get(id) : undefined;
    const away = person !== undefined && AWAY.includes(person.place);
    carried.visible = away && dusk > 0;
    if (carried.visible) this.#carry(carried, person!, picture, glows * (person!.shown ? 1 : 0));
    if (!spot) return;
    // Where the ice has come it is dark.
    const left = away ? 0 : 1 - freezing.taken(spot.place().x);
    this.#show(spot, left > 0.5 ? picture : this.#out, glows * left, dusk);
  }

  /** One that hangs in the town, cold as long as its owner has it along. */
  #show({ sprite, large, place }: Spot, picture: Texture, strength: number, dusk: number): void {
    const { lamps, back } = this.#scene;
    const { x, y } = place();
    if (large) sprite.tint = mixColor(WHITE, COLD_GLASS, picture === this.#out ? dusk : 0);
    else {
      sprite.visible = dusk > 0;
      sprite.alpha = dusk;
      sprite.texture = picture;
      sprite.position.set(x, y);
    }
    lamps.shine(x + back.thrust, y + (large ? 7 : 5), RADIUS, FLAME, 0.8 * strength);
  }

  #carry(carried: Sprite, { root, direction, place }: Person, picture: Texture, strength: number): void {
    const { lamps, back } = this.#scene;
    const onRope = place === 'rope';
    const box = onRope ? this.#onRope : this.#onGround;
    if (carried.parent !== box) box.addChild(carried);
    carried.texture = picture;
    const [x, y] = [root.x + direction * HAND.x, root.y + HAND.y];
    carried.position.set(x, y);
    lamps.shine(x + (onRope ? back.thrust : 0), y + 5, RADIUS, FLAME, strength);
  }

  /** Flickers, longer and longer dark in between, and goes out with a wisp of smoke. */
  #die(lamp: Lamp, step: number): void {
    const before = lamp.dying;
    lamp.dying += step;
    if (before >= DIES_MS || this.#scene.hours.dark === 0) return void (lamp.lit = 0);
    const left = 1 - lamp.dying / DIES_MS;
    lamp.lit = Math.sin(lamp.dying * 0.021) > 0.9 - 1.5 * left ? left : 0.12 * left;
    if (lamp.dying < DIES_MS || !lamp.spot) return;
    const { x, y } = lamp.spot.place();
    this.#effects.smoke(x, y);
  }

  /** Fires and windows. */
  #shineOut({ clock }: Moment, step: number): void {
    const { lamps, back, calm, freezing } = this.#scene;
    const passed = Math.min(this.#circle, CIRCLE.lasts - this.#circle);
    const higher = CIRCLE.reach * Math.min(1, passed / CIRCLE.comes);
    for (const building of this.#town.all()) {
      const { kind, id, finished } = building;
      const light = LIGHTS[kind];
      if (!light || !finished) continue;
      const [x, y] = [building.x(light), building.y(light)];
      const flicker = calm ? 1 : 0.9 + 0.06 * Math.sin(clock * 0.013 + id * 5) + 0.04 * Math.sin(clock * 0.0051);
      const radius = light.radius * (kind === 'hearth' ? 1 + higher : 1);
      const left = lerp(1, kind === 'hearth' ? EMBERS : 0, this.#hushed) * (1 - freezing.taken(x));
      lamps.shine(x + back.thrust, y, radius, light.color, flicker * left);
      if (kind === 'hearth' && Math.random() < higher * step * 0.02) this.#effects.ember(x, y - 8);
    }
  }
}
