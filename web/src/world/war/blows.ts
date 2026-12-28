import { fx } from '../../assets/manifest';
import { Head, ROAR_LASTS, STOMP_HITS, TOSS_HITS } from '../../generated/layout';
import { BEAST_MOTION } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Shock } from './shock';
import { Shout } from './shout';

const SHAKING = BEAST_MOTION.indexOf('shaking');
const EXHAUSTED = BEAST_MOTION.indexOf('exhausted');
/** Where the forelegs come down, from the beast's centre. */
const FOREFEET = 118;
/** Milliseconds the whole picture stands still in the moment of the blow. */
const HOLD_MS = { stomp: 65, toss: 75 } as const;
/** While the beast shakes itself, one jolt after the other. */
const RATTLE_MS = 210;
const TREMOR_MS = 95;

/** What the beast's blows do to everything around it: the picture holds its breath, earth flies, the land jumps. */
export class Blows {
  readonly #scene: Scene;
  readonly #bursts: Bursts;
  readonly #shock: Shock;
  readonly #shout: Shout;
  #stomp = 0;
  #toss = 0;
  #roar = 0;
  #rattle = 0;

  constructor(scene: Scene, bursts: Bursts, shock: Shock) {
    this.#scene = scene;
    this.#bursts = bursts;
    this.#shock = shock;
    this.#shout = new Shout(scene, scene.textures.one(fx.flake).source);
  }

  update(moment: Moment, step: number): void {
    const stomp = this.#age(moment, Head.Stomp);
    const toss = this.#age(moment, Head.Toss);
    const roar = this.#age(moment, Head.Roar);
    if (this.#stomp < STOMP_HITS && stomp >= STOMP_HITS) {
      if (moment.frame.current[Head.Motion] === EXHAUSTED) this.#kicks();
      else this.#stomps();
    }
    // Against the wyrm it throws itself as far as its legs reach.
    if (toss > 0 && this.#toss === 0) this.#scene.beast.perform('toss', moment.frame.current[Head.Wyrm]! > 0 ? 1.7 : 1);
    if (this.#toss < TOSS_HITS && toss >= TOSS_HITS) this.#tosses();
    if (roar > 0 && this.#roar === 0) this.#scene.beast.perform('roar');
    this.#roars(roar, step);
    this.#stomp = stomp;
    this.#toss = toss;
    this.#roar = roar;
    this.#shout.update(step);

    if (moment.frame.current[Head.Motion] !== SHAKING) return;
    this.#rattle -= step;
    if (this.#rattle > 0) return;
    this.#rattle = RATTLE_MS;
    this.#scene.jolt(0.4);
    this.#bursts.dust((Math.random() - 0.5) * 300, -50 - Math.random() * 90, 70, 3);
  }

  destroy(): void {
    this.#shout.destroy();
  }

  /** Ticks since a blow began, 0 while there is none. Runs ahead of the last tick, as those it hits do. */
  #age({ frame: { current, alpha } }: Moment, slot: number): number {
    const ticks = current[slot]!;
    return ticks === 0 ? 0 : ticks + alpha;
  }

  #stomps(): void {
    this.#scene.sound('beast/stomp', FOREFEET);
    this.#scene.freeze(HOLD_MS.stomp);
    this.#scene.quake(FOREFEET, 2.1);
    this.#shock.strike(FOREFEET, 1);
    this.#bursts.ring(FOREFEET, 1);
    this.#bursts.rubble('earth', FOREFEET, 2, 92, 72, 330);
    this.#bursts.rubble('rock', FOREFEET, 2, 60, 12, 240);
    this.#bursts.plume(FOREFEET, 130, 26, 260);
  }

  /** One hoof from under a beast that lies there worn out. */
  #kicks(): void {
    this.#scene.sound('beast/step-earth', FOREFEET, { gain: 1.4 });
    this.#scene.quake(FOREFEET, 0.7);
    this.#shock.strike(FOREFEET + 20, 0.35);
    this.#bursts.rubble('earth', FOREFEET + 24, 2, 40, 22, 210);
  }

  #tosses(): void {
    const { nose } = this.#scene.beast;
    this.#scene.freeze(HOLD_MS.toss);
    this.#scene.quake(nose.x, 1.1);
    this.#shock.strike(nose.x + 20, 0.6);
    this.#bursts.rubble('earth', nose.x + 14, 2, 50, 18, 240);
    this.#bursts.dust(nose.x + 14, 2, 90, 9);
  }

  #roars(age: number, step: number): void {
    // It sounds once the mouth is open.
    const loud = age > 4.5 && age < ROAR_LASTS - 3;
    if (!loud) return;
    const { nose } = this.#scene.beast;
    if (this.#roar <= 4.5) {
      this.#shout.start();
      this.#scene.quake(nose.x, 0.9);
      this.#shock.strike(nose.x, 0.5);
    }
    this.#rattle -= step;
    if (this.#rattle > 0) return;
    this.#rattle = TREMOR_MS;
    this.#scene.jolt(0.35);
    this.#bursts.gust(nose.x + 30, 60, 5);
    this.#bursts.spittle(nose.x, nose.y + 12, 4);
  }
}
