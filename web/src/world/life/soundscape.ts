import {
  BUILDINGSLOT_STRIDE,
  BuildingSlot,
  FOESLOT_STRIDE,
  FoeSlot,
  Head,
  RESIDENTSLOT_STRIDE,
  ResidentSlot,
} from '../../generated/layout';
import { BEAST_MOTION, BIOME, FOE_KIND, PLACE, type Biome } from '../../generated/types';
import type { Levels, SoundName } from '../../sound';
import type { ActName } from '../beast/acts';
import { clamp, lerp, smoothstep } from '../math';
import type { Moment, Scene } from '../scene';
import { between } from './rows';

/** What a hoof sounds like on the ground of each land. In the water it is always the same. */
const GROUND: Readonly<Record<Biome, SoundName>> = {
  meadow: 'beast/step-earth',
  highland: 'beast/step-gravel',
  ruins: 'beast/step-stone',
  desert: 'beast/step-sand',
  fungal: 'beast/step-moss',
  sea: 'beast/step-sand',
};
/** The voice of a land by day and by night, and how much of the first is left at night. */
const LANDS: Readonly<Record<Biome, { day: keyof Levels; night: Levels; left: number }>> = {
  meadow: { day: 'air/meadow', night: { 'air/night': 1 }, left: 0.15 },
  highland: { day: 'air/highland', night: { 'air/night': 0.35, 'air/dark': 0.5 }, left: 0.4 },
  ruins: { day: 'air/ruins', night: { 'air/dark': 0.45 }, left: 0.8 },
  desert: { day: 'air/desert', night: { 'air/dark': 0.8 }, left: 0.4 },
  fungal: { day: 'air/fungal', night: { 'air/night': 0.3 }, left: 0.9 },
  sea: { day: 'air/sea', night: { 'air/dark': 0.3 }, left: 0.9 },
};
/** What lives there and is heard now and then, by day and by night. On a round it would be a clock. */
const CALLS: Readonly<Record<Biome, readonly [day: SoundName, night: SoundName | null]>> = {
  meadow: ['life/lark', 'life/owl'],
  highland: ['life/hawk', 'life/owl'],
  ruins: ['life/shutter', 'life/drip'],
  desert: ['life/dune', 'life/dune'],
  fungal: ['life/spore', 'life/spore'],
  sea: ['life/gull', null],
};
const CALLS_MS = [6_000, 21_000] as const;
/** How much is left of the wind and the crickets when nobody calls any more. */
const SHY = 0.45;
/** Units before and behind a border in which one land goes over into the other. */
const BORDER = 260;
/** People from which on the town sounds as busy as it gets. */
const BUSY = 14;
/** How often what goes on all the time is looked at again, in milliseconds. */
const EVERY_MS = 120;
/** So long the circle around the fire can be heard, see `CIRCLE` in lanterns.ts. */
const CIRCLE_MS = 24_000;
/** Milliseconds from one to the next. */
const BREATHES = { asleep: 5_600, worn: 3_300, panting: 2_100 } as const;
const MUNCHES_MS = 2_600;
const SNORTS = [17_000, 46_000] as const;
const GRUMBLES = [8_000, 15_000] as const;
/** Permille from which on it grumbles, and pants. */
const CROSS = 300;
const HOT = 520;
/** Units within which a cart, a fire on the road can be heard. */
const CART_REACH = 700;
const FIRE_REACH = 520;
/** The first steps after a rest are heavy. Whoever has walked for a while does not hear them any more. */
const STEPS = { first: 1.35, later: 0.72, fades: 45_000, heavy: 4 } as const;
/** How often what hangs in the town answers a step. */
const SWAYS = 0.16;
/** Permille of lean and of load at which the timbers groan as much as they can. */
const GROANS = { lean: 320, load: 420 } as const;

const GROUND_PLACE = PLACE.indexOf('ground');
const CART = FOE_KIND.indexOf('cart');

/** What can be heard without anything happening: hooves, breath, wind and weather, fire, and the life of the town. */
export class Soundscape {
  readonly #scene: Scene;
  #footfalls = 0;
  #bolts = 0;
  #wait = 0;
  #breath = 0;
  #munch = 0;
  #snort: number = SNORTS[0];
  #grumble = 0;
  #circle = 0;
  #call: number = CALLS_MS[0];
  /** Milliseconds and steps since the beast has stood still. */
  #walked = 0;
  #steps = 0;

  constructor(scene: Scene) {
    this.#scene = scene;
    this.#footfalls = scene.beast.footfall.count;
    this.#bolts = scene.weather.bolt.number;
  }

  /** Its head begins a scene. When its jaws close and its teeth meet, red/deeds.ts knows. */
  perform(act: ActName): void {
    const { beast, tide } = this.#scene;
    const { x } = beast.mouth;
    if (act === 'hurt' || act === 'cry') this.#scene.sound('beast/hurt', x, { rate: act === 'cry' ? 1.12 : 1 });
    if (act === 'toss') this.#scene.sound('beast/swing', x, { after: 0.28 });
    if (act === 'roar') this.#scene.sound(tide.crimson > 0.5 ? 'beast/roar-red' : 'beast/roar', x);
  }

  /** All have sat down by the fire. */
  gather(): void {
    this.#circle = CIRCLE_MS;
  }

  /** `step`: milliseconds of game time. */
  update(moment: Moment, step: number): void {
    this.#walked = moment.speed < 1 ? 0 : this.#walked + step;
    if (this.#walked === 0) this.#steps = 0;
    this.#walk(moment);
    this.#thunder();
    if (moment.frame.current[Head.Outcome] === 0) this.#breathe(moment, step);
    this.#circle = Math.max(0, this.#circle - step);
    this.#wait -= moment.realDt;
    if (this.#wait > 0) return;
    this.#wait = EVERY_MS;
    this.#scene.airs(this.#levels(moment, step));
  }

  destroy(): void {
    this.#scene.airs({});
  }

  /** Every hoof that comes down, and now and then a beam that does not like it. */
  #walk({ frame: { current }, beastX, goal, speed }: Moment): void {
    const { beast, water } = this.#scene;
    const { count, force, x: worldX } = beast.footfall;
    if (count === this.#footfalls) return;
    this.#footfalls = count;
    if (speed < 1) return;
    const x = worldX - beastX;
    // Nothing lies behind the very first stretch.
    const behind = worldX * 1000 < current[Head.LegStart]! && current[Head.PrevBiome]! >= 0;
    const land = goal !== null && worldX > goal ? 'meadow' : BIOME[current[behind ? Head.PrevBiome : Head.Biome]!]!;
    const { first, later, fades, heavy } = STEPS;
    const habit = this.#steps++ < heavy ? first : lerp(1, later, clamp(this.#walked / fades, 0, 1));
    const gain = habit * (0.5 + 0.5 * clamp(force, 0, 1));
    this.#scene.sound(water.wet(x) ? 'beast/step-water' : GROUND[land], x, { gain });
    if (Math.random() < SWAYS) this.#scene.sound('town/sway', between(-130, 130), { after: between(0.08, 0.3) });
    // How it groans tells how crooked and how heavy the town sits.
    const lean = Math.abs(current[Head.Lean]!) / GROANS.lean;
    const load = (current[Head.Load]! - 700) / GROANS.load;
    const groans = clamp(Math.max(lean, load), 0, 1);
    if (Math.random() > 0.07 + 0.5 * groans) return;
    this.#scene.sound('beast/creak', between(-140, 140), {
      gain: 0.45 + 0.85 * groans,
      after: 0.12,
      rate: 1 - 0.12 * groans,
    });
  }

  #thunder(): void {
    const { bolt } = this.#scene.weather;
    if (bolt.number === this.#bolts) return;
    this.#bolts = bolt.number;
    // The light is faster.
    this.#scene.sound('sky/thunder', bolt.x, { after: between(0.4, 2.4), gain: between(0.5, 1) });
  }

  #breathe({ frame: { current }, speed }: Moment, step: number): void {
    const { beast, chill } = this.#scene;
    const { x } = beast.nose;
    const motion = BEAST_MOTION[current[Head.Motion]!]!;
    const lies = (motion === 'resting' || motion === 'exhausted') && speed < 1;
    const pants = current[Head.Heat]! > HOT || motion === 'exhausted';
    this.#breath -= step;
    if ((lies || pants) && this.#breath <= 0) {
      const every = current[Head.Heat]! > HOT ? BREATHES.panting : lies && !pants ? BREATHES.asleep : BREATHES.worn;
      this.#breath = every;
      this.#scene.sound('beast/breath', x, { rate: every === BREATHES.asleep ? 1 : 1.3, gain: pants ? 1.2 : 0.8 });
    }
    this.#munch -= step;
    if (motion === 'grazing' && this.#munch <= 0) {
      this.#munch = MUNCHES_MS;
      this.#scene.sound('beast/munch', x, { gain: 0.7 });
    }
    // Tired and cold ones breathe harder.
    const weary = Math.max(1 - current[Head.Stamina]! / 700, chill);
    this.#snort -= step * (1 + 1.5 * clamp(weary, 0, 1));
    if (motion === 'walking' && this.#snort <= 0) {
      this.#snort = between(...SNORTS);
      this.#scene.sound('beast/snort', x);
    }
    const angry = current[Head.Anger]! > CROSS && motion !== 'bristling' && motion !== 'shaking';
    this.#grumble = angry ? this.#grumble - step : between(...GRUMBLES) / 2;
    if (this.#grumble > 0) return;
    this.#grumble = between(...GRUMBLES);
    this.#scene.sound('beast/grumble', x, { gain: 0.5 + current[Head.Anger]! / 1600 });
  }

  #levels({ frame: { current }, beastX, goal }: Moment, step: number): Levels {
    const { hours, weather, chill, tide, breath, hushed, view } = this.#scene;
    const levels: Levels = {};
    const add = (name: keyof Levels, level: number) => {
      if (level > 0) levels[name] = Math.min(1.2, (levels[name] ?? 0) + level);
    };
    const night = hours.dark;
    const felt = weather.at(0);
    const kind = weather.showing;
    /** Fog swallows what is far away, a storm drowns it, and before the frost everything falls silent. */
    const open =
      (1 - 0.7 * chill) * (1 - 0.6 * tide.crimson) * (1 - felt * (kind === 'fog' ? 0.5 : kind === 'rain' ? 0.6 : 0.9));

    const speak = (land: Biome, share: number) => {
      const { day, night: dark, left } = LANDS[land];
      add(day, share * open * (1 - night * (1 - left)));
      for (const [name, level] of Object.entries(dark) as [keyof Levels, number][])
        add(name, share * open * night * level);
    };
    const valley = goal === null ? 0 : smoothstep(goal - 300, goal + 120, beastX);
    const come = smoothstep(-BORDER, BORDER, beastX - current[Head.LegStart]! / 1000);
    const here = BIOME[current[Head.Biome]!]!;
    speak(BIOME[current[Head.PrevBiome]!] ?? here, (1 - come) * (1 - valley));
    speak(here, come * (1 - valley));
    add('air/valley', valley);
    this.#answer(
      CALLS[come > 0.5 ? here : (BIOME[current[Head.PrevBiome]!] ?? here)],
      night,
      open * (1 - valley),
      current[Head.FoesLen]! > 0 || current[Head.Wyrm]! > 0,
      step,
    );

    if (kind === 'rain') add('air/rain', felt);
    if (kind === 'storm') {
      add('air/storm', felt * (0.55 + 0.45 * weather.taut));
      add('air/rain', 0.7 * felt);
    }
    if (kind === 'sandstorm') add('air/sandstorm', felt);
    add('air/frost', Math.max(chill ** 1.3, current[Head.Cold]! / 1000));
    add('air/red', 0.5 * tide.crimson + 0.5 * tide.reign);

    const alarmed = current[Head.Arms]! > 0 || current[Head.FoesLen]! > 0 || current[Head.Bracing]! > 0;
    const quiet = Math.max(night, felt * 0.7, chill * 0.8, alarmed ? 1 : 0);
    add('air/town', (1 - quiet) * Math.min(1, this.#aboard(current) / BUSY));
    add('air/hearth', 0.45 + 0.55 * night);
    if (this.#circle > 0) add('air/circle', Math.min(1, this.#circle / 2_500));
    this.#burn(current, beastX, add);

    // While everybody holds their breath, and while it takes somebody, the world does so, too.
    const still = hushed ? 0.12 : 1 - 0.75 * breath.value;
    const behindMenu = view.shot.get() === 'title' ? 0.6 : 1;
    for (const name of Object.keys(levels) as (keyof Levels)[]) levels[name]! *= still * behindMenu;
    return levels;
  }

  /** Something calls, from somewhere, unless it hides from whoever is on the road. */
  #answer([day, dark]: (typeof CALLS)[Biome], night: number, open: number, feared: boolean, step: number): void {
    // Looked at so seldom that every look stands for all the pictures since the last one.
    this.#call -= Math.max(step, step > 0 ? EVERY_MS : 0);
    if (this.#call > 0) return;
    this.#call = between(...CALLS_MS);
    const who = night > 0.5 ? dark : day;
    if (who && open > SHY && !feared) this.#scene.sound(who, between(-560, 560), { gain: open * between(0.5, 1) });
  }

  #aboard(current: Int32Array): number {
    const start = current[Head.ResidentsAt]!;
    let count = 0;
    for (let i = 0; i < current[Head.ResidentsLen]!; i++)
      if (current[start + i * RESIDENTSLOT_STRIDE + ResidentSlot.Place] !== GROUND_PLACE) count++;
    return count;
  }

  /** Houses and roads in flames, and a cart that drags its chains behind us. */
  #burn(current: Int32Array, beastX: number, add: (name: keyof Levels, level: number) => void): void {
    const houses = current[Head.BuildingsAt]!;
    let fires = 0;
    for (let i = 0; i < current[Head.BuildingsLen]!; i++)
      if (current[houses + i * BUILDINGSLOT_STRIDE + BuildingSlot.Fire]! > 0) fires++;
    add('air/blaze', Math.min(1, 0.6 * fires));
    if (current[Head.RoadFire]! > 0) {
      const away = Math.abs(current[Head.RoadFireX]! / 1000 - beastX);
      add('air/blaze', clamp(1.3 - away / FIRE_REACH, 0, 1));
    }
    const foes = current[Head.FoesAt]!;
    for (let i = 0; i < current[Head.FoesLen]!; i++) {
      const row = foes + i * FOESLOT_STRIDE;
      if (current[row + FoeSlot.Kind] !== CART || current[row + FoeSlot.Hp]! <= 0) continue;
      add('air/cart', clamp(1.2 - Math.abs(current[row + FoeSlot.X]! / 1000 - beastX) / CART_REACH, 0, 1));
    }
  }
}
