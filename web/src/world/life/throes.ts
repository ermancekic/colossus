import type { Cue } from '../beast/freezing';
import { smoothstep } from '../math';
import type { Moment, Scene } from '../scene';
import type { Effects } from './effects';
import { between } from './rows';

/** Places on the body from which ice flies: where the hind legs stand, and rows between the back and the fringe. */
const HIND_LEGS = [-110, -94] as const;
const FLANK = [-150, -52] as const;
/** Milliseconds from one cloud of breath to the next while it cries out. */
const PUFFS = 130;
/** Seconds of breath in each cry, and in the last one, which is hardly any. */
const BREATH: Partial<Record<Cue, number>> = { bites: 0.5, screams: 1.1, wails: 1.6, gasps: 0.3 };
/** The heart beats more and more quietly. */
const BEATS = [1.2, 0.9, 0.55] as const;
/** The light of the night catches in the ice: where, how far around that, and from when to when it comes. */
const GLEAMS = {
  x: [-170, -80, 10, 100, 190, 270],
  y: -112,
  radius: 78,
  color: 0xd6ecff,
  comes: [9800, 12_600],
} as const;
/** The world stands still for so long once all of it is ice. */
const HUSH_MS = 5200;

/** What is heard of the ice that takes the beast, and what flies about. See beast/freezing.ts for the times. */
export class Throes {
  readonly #scene: Scene;
  readonly #effects: Effects;
  /** Milliseconds it still breathes out, and until the next cloud. */
  #breathes = 0;
  #puff = 0;
  #beats = 0;

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
  }

  update(moment: Moment, step: number): void {
    const { freezing, beast } = this.#scene;
    for (const cue of freezing.cues) this.#tell(cue);
    const gleam = freezing.age < 0 ? 0 : 0.62 * smoothstep(...GLEAMS.comes, freezing.age);
    for (const x of GLEAMS.x) this.#scene.lamps.shine(x, GLEAMS.y, GLEAMS.radius, GLEAMS.color, gleam);
    this.#breathes = Math.max(0, this.#breathes - step);
    this.#puff -= step;
    if (this.#breathes === 0 || this.#puff > 0 || moment.dt === 0) return;
    this.#puff = PUFFS;
    this.#effects.breath(beast.mouth.x + 6, beast.mouth.y + between(-4, 3));
  }

  #tell(cue: Cue): void {
    const scene = this.#scene;
    const { freezing, beast, tide, breath } = scene;
    const { front, age } = freezing;
    const mouth = beast.mouth.x;
    const roars = tide.crimson > 0.5 ? 'beast/roar-red' : 'beast/roar';
    this.#breathes = Math.max(this.#breathes, 1000 * (BREATH[cue] ?? 0));
    switch (cue) {
      case 'bites':
        scene.sound('frost/crack', front, { gain: age < 0 ? 0.6 : 1 });
        this.#splinter(front - 12, front + 8, age < 0 ? 5 : 9);
        if (age >= 0) scene.jolt(0.25);
        break;
      case 'bursts':
        scene.sound('frost/crack', front, { rate: 1.25 });
        scene.sound('frost/crack', front - 60, { rate: 1.5, after: 0.24, gain: 0.8 });
        this.#splinter(-190, front, 30);
        break;
      case 'grips':
        this.#beats = 0;
        scene.sound('frost/arrives', -220, { gain: 0.9 });
        scene.sound('beast/hurt', mouth);
        this.#shatter(8);
        scene.jolt(0.6);
        break;
      case 'screams':
        scene.sound(roars, mouth, { rate: 1.06, gain: 1.15 });
        scene.jolt(0.4);
        break;
      case 'slams':
        scene.sound('beast/stomp', 110, { gain: 0.8 });
        scene.sound('frost/crack', -100, { gain: 1.2, after: 0.05 });
        this.#shatter(22);
        break;
      case 'strains':
        scene.sound('beast/grumble', mouth, { rate: 1.18, gain: 1.4 });
        scene.sound('beast/creak', -40, { gain: 1.1, after: 0.3 });
        break;
      case 'wails':
        // Its voice breaks, and what is left of it calls once more.
        scene.sound(roars, mouth, { rate: 0.86, gain: 0.8 });
        scene.sound('beast/call', mouth, { rate: 0.8, gain: 1.3, after: 1.5 });
        break;
      case 'heart':
        scene.sound('beast/heart', 60, { gain: BEATS[Math.min(this.#beats++, BEATS.length - 1)], rate: 0.88 });
        break;
      case 'gasps':
        scene.sound('beast/last-breath', mouth);
        break;
      case 'stands':
        scene.sound('frost/crack', mouth, { rate: 0.55, gain: 1.3 });
        scene.jolt(0.3);
        breath.lull(HUSH_MS);
        break;
    }
  }

  /** Ice bursts off the body between two columns. */
  #splinter(from: number, to: number, count: number): void {
    const { back } = this.#scene;
    for (let i = 0; i < count; i++) {
      const x = between(from, to);
      this.#effects.crumbs('ice', x, between(back.surface(x) - 4, FLANK[1]), 0, 1);
    }
  }

  /** It tears at its hind legs, and the ice around them holds. */
  #shatter(count: number): void {
    for (const x of HIND_LEGS) this.#effects.crumbs('ice', x + between(-8, 8), -12, between(-1, 1), count / 2);
    this.#splinter(...FLANK, count / 2);
  }
}
