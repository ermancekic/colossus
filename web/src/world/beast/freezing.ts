/**
 * How the Frost takes the beast. While it lives, rime creeps over it from the
 * tail, the further the less life is left, and bursts off when it gets away.
 * If it dies of the cold, its last seconds are told here: the hind legs freeze
 * to the road, it tears at them and screams, and the ice climbs over the back
 * and the neck, until the eye that looks for the valley does not move any more.
 *
 * Only times and poses. What there is to see of it is drawn by ice.ts, what
 * there is to hear and who walks on without it is told by life/throes.ts.
 */
import { Head } from '../../generated/layout';
import { BEAST_MOTION } from '../../generated/types';
import { approach, clamp, lerp, smoothstep, valueAt, type Curve } from '../math';
import type { Moment } from '../scene';
import type { Face } from './temper';

/** What begins in this very picture. */
export type Cue =
  /** The ice takes another piece of it. */
  | 'bites'
  /** It got away, and everything bursts off. */
  | 'bursts'
  | 'grips'
  | 'screams'
  | 'slams'
  | 'strains'
  | 'wails'
  | 'heart'
  | 'gasps'
  | 'stands';

const NOWHERE = -Infinity;
/** Units from the centre of the beast: the tip of its tail, and its muzzle once it looks ahead. */
const TAIL = -218;
const MUZZLE = 318;
/** From here on back the Frost touches it. Nobody is colder than that. */
const TOUCHES = -200;
/** Where the rime ends on a living beast, at the first touch and with its last strength, and how far that may be ahead of the Frost. */
const RIME = { first: -168, last: 52, ahead: 104 } as const;
/** It does not flow, it bites: units at once, how fast, and milliseconds until the next time. */
const BITES = { way: 30, ms: 360, least: 2600, more: 2200 } as const;
/** Units per second in which it bursts off, and milliseconds until it does. */
const THAWS = { speed: 300, after: 500 } as const;
/** Units per second in which it grows over a beast that has died of something else. */
const BURIES = 15;
/** The fog rolls along with the ice, so much ahead of it. */
const FOG_AHEAD = 52;
/** Units behind its front after which there is no give left in anything. */
const HOLDS = 34;

const DEAD = BEAST_MOTION.indexOf('dead');

// ---------------------------------------------------------- the last seconds
// All times are milliseconds since its death, all angles degrees.

/** Share of the way from where the rime was to the muzzle. */
const CREEPS: Curve = [
  [0, 0],
  [420, 0.09],
  [2650, 0.15],
  // Its own hooves drive the ice on.
  [2950, 0.32],
  [4300, 0.4],
  [4650, 0.5],
  [6500, 0.58],
  [6850, 0.68],
  [8600, 0.78],
  [10_400, 1],
];
/** How far it rears up on hind legs that will not let go. */
const REARS: Curve = [
  [950, 0],
  [1700, 1],
  [2380, 0.86],
  [2700, 0],
];
const NECK: Curve = [
  [0, 8],
  [220, -14],
  [900, 6],
  [1250, 12],
  [1650, -28],
  [2400, -24],
  [2760, 24],
  [3400, 32],
  [4200, 22],
  [5000, 30],
  [5500, 12],
  [6000, -24],
  [7300, -27],
  [8100, -9],
  [8700, -7],
];
const HEAD: Curve = [
  [0, 4],
  [220, -20],
  [900, 6],
  [1250, 18],
  [1600, -32],
  [2400, -28],
  [2760, 18],
  [3400, 16],
  [4200, -4],
  [5000, 12],
  [5500, 12],
  [6000, -34],
  [7300, -28],
  [8100, -6],
  [8700, -4],
];
const TREMBLES: Curve = [
  [0, 0.2],
  [900, 0.5],
  [1700, 0.9],
  [2650, 0.3],
  [3300, 0.85],
  [5100, 0.6],
  [7600, 0.35],
  [9400, 0],
];
const BREATHES: Curve = [
  [0, 1.7],
  [5000, 1.5],
  [8000, 0.5],
  [9600, 0],
];
/** The face it makes from then on. */
const FACES: readonly (readonly [from: number, face: Face])[] = [
  [0, 'pain'],
  [1350, 'scream'],
  [2600, 'pain'],
  [5700, 'scream'],
  [6450, 'pain'],
  [6800, 'scream'],
  [7500, 'pain'],
  [8250, 'gasp'],
];
const CUES: readonly (readonly [at: number, cue: Cue])[] = [
  [0, 'grips'],
  [1330, 'screams'],
  [2700, 'slams'],
  [3350, 'strains'],
  [4400, 'bites'],
  [5650, 'wails'],
  [6600, 'bites'],
  [7700, 'heart'],
  [8150, 'gasps'],
  [8900, 'heart'],
  [9700, 'bites'],
  [10_250, 'heart'],
  [10_900, 'stands'],
];
/** A tear runs down its cheek, and does not get far. */
const TEAR = [8400, 9500] as const;
/** While its face tells everything, nothing else is shown. The camera needs about a second to get there. */
const CLOSE = [4700, 10_900] as const;
/** The fog before it thins out, so that it can be seen how it stands there. */
const CLEARS = [9800, 12_500] as const;
/** From now on it does not move any more, and words may come. */
const STILL = 11_500;
/** A light runs over the ice once all of it is still. */
const SHEEN = { from: 10_900, lasts: 1300, x: [-330, 520] } as const;
/** Whoever is left has climbed down meanwhile. */
const SET_OUT = CLOSE[0] + 1000;

/** Its pose in the last seconds, in radians where it is an angle. */
export interface Throes {
  readonly neck: number;
  readonly head: number;
  readonly ear: number;
  readonly face: Face;
  readonly rear: number;
  readonly tremble: number;
  readonly breathRate: number;
}

const DEGREE = Math.PI / 180;

export class Freezing {
  /** Units from its centre up to which there is ice on it, -Infinity while there is none. */
  front = NOWHERE;
  /** 0 while it is only rime on the fur, 1 once it is one with the fur. */
  solid = 0;
  /** Milliseconds since the cold has killed it, -1 as long as it has not. */
  age = -1;
  /** What begins in this picture. */
  readonly cues: Cue[] = [];
  #from = 0;
  /** Where the bite that is just coming will end, and the time until the next one. */
  #to = NOWHERE;
  #wait = 0;
  #loose = 0;
  #clock = -1;
  /** Somebody watches how it dies. */
  #watched = false;

  /** Another journey is shown. */
  reset(): void {
    this.front = this.#to = NOWHERE;
    this.solid = this.#wait = this.#loose = 0;
    this.age = this.#clock = -1;
    this.#watched = false;
    this.cues.length = 0;
  }

  /** `dies`: the journey has ended, and it was the cold. `told`: the picture tells it right now. */
  update({ frame: { current }, beastX, frost, clock }: Moment, dies: boolean, told: boolean): void {
    const fresh = this.#clock < 0;
    const ms = fresh ? 0 : clock - this.#clock;
    this.#clock = clock;
    this.cues.length = 0;
    // Whoever has seen enough finds it as it stands there.
    const enough = this.#watched && !told;
    this.#watched = told;
    if (dies) return this.#die(ms, fresh || enough);
    this.age = -1;
    const edge = frost - beastX;
    if (current[Head.Motion] === DEAD) return this.#bury(ms, edge);
    this.solid = 0;
    if (edge < TOUCHES) return this.#thaw(ms, fresh);
    this.#loose = 0;
    const life = clamp(current[Head.Health]! / 1000, 0, 1);
    this.#bite(Math.min(edge + RIME.ahead, lerp(RIME.last, RIME.first, life)), ms, fresh);
  }

  /** How much of what is there the ice has taken for good, 0..1: nothing before it dies. */
  taken(x: number): number {
    return this.age < 0 ? 0 : clamp((this.front - x) / HOLDS, 0, 1);
  }

  /** Units from its centre to where the fog has rolled, `null` as long as the game knows that better. */
  get fog(): number | null {
    return this.age < 0 ? null : this.front + FOG_AHEAD;
  }

  /** How much of the fog that rolls past before it is left, 0..1. */
  get veil(): number {
    return this.age < 0 ? 1 : lerp(0.45, 0.1, smoothstep(...CLEARS, this.age));
  }

  /** How far a tear has come down its cheek, 0..1. */
  get tear(): number {
    return this.age < 0 ? 0 : smoothstep(...TEAR, this.age);
  }

  /** The ice has closed over it. */
  get still(): boolean {
    return this.age >= STILL;
  }

  /** Its face fills the picture. */
  get close(): boolean {
    return this.age >= CLOSE[0] && this.age < CLOSE[1];
  }

  /** Units from its centre to the light that runs over the ice, `null` most of the time. */
  get sheen(): number | null {
    const part = (this.age - SHEEN.from) / SHEEN.lasts;
    return this.age < 0 || part < 0 || part > 1 ? null : lerp(...SHEEN.x, part);
  }

  /** Milliseconds since those who are left have set out on foot, -1 before. */
  get trek(): number {
    return this.age < SET_OUT ? -1 : this.age - SET_OUT;
  }

  get throes(): Throes | null {
    const { age } = this;
    if (age < 0) return null;
    let face: Face = 'pain';
    for (const [from, next] of FACES) if (age >= from) face = next;
    // It shivers with everything that can still move.
    const shivers = valueAt(TREMBLES, age) * Math.sin(age * 0.047);
    return {
      neck: (valueAt(NECK, age) + 1.1 * shivers) * DEGREE,
      head: (valueAt(HEAD, age) - 1.8 * shivers) * DEGREE,
      ear: lerp(40, 14, smoothstep(7600, 8800, age)) * DEGREE,
      face,
      rear: valueAt(REARS, age),
      tremble: valueAt(TREMBLES, age),
      breathRate: valueAt(BREATHES, age),
    };
  }

  /** Piece by piece, up to `goal`. */
  #bite(goal: number, ms: number, fresh: boolean): void {
    if (fresh) {
      this.front = this.#to = goal;
      return;
    }
    if (this.front === NOWHERE) this.front = this.#to = TAIL;
    this.#wait -= ms;
    if (this.#wait <= 0 && this.front >= this.#to && goal > this.front + BITES.way / 3) {
      this.#to = Math.min(goal, this.front + BITES.way);
      this.#wait = BITES.least + BITES.more * Math.random();
      this.cues.push('bites');
    }
    this.front = approach(this.front, Math.max(this.front, this.#to), (BITES.way * ms) / BITES.ms);
  }

  #thaw(ms: number, fresh: boolean): void {
    if (this.front === NOWHERE) return;
    this.#loose += ms;
    if (fresh || this.front <= TAIL) this.front = this.#to = NOWHERE;
    else if (this.#loose > THAWS.after) {
      if (this.#loose - ms <= THAWS.after) this.cues.push('bursts');
      this.front = this.#to = this.front - (THAWS.speed * ms) / 1000;
    }
  }

  /** Whatever the Frost finds it keeps. */
  #bury(ms: number, edge: number): void {
    if (edge < TOUCHES) return;
    this.front = Math.min(MUZZLE, Math.max(this.front, TAIL) + (BURIES * ms) / 1000);
    this.solid = Math.min(1, this.solid + ms / 12_000);
  }

  /** `over`: without telling how. */
  #die(ms: number, over: boolean): void {
    const before = this.age;
    if (before < 0) this.#from = Math.max(this.front, TAIL);
    this.age = over ? Math.max(before, SHEEN.from + SHEEN.lasts) : before < 0 ? 0 : before + ms;
    if (!over) for (const [at, cue] of CUES) if (at > before && at <= this.age) this.cues.push(cue);
    this.front = lerp(this.#from, MUZZLE, valueAt(CREEPS, this.age));
    this.solid = smoothstep(0, 5200, this.age);
  }
}
