/** The three sliders of the settings, and where everything that sounds comes together. */
export type Bus = 'music' | 'world' | 'ui';

/** Steps of a slider. */
export const LOUDEST = 10;

export interface Volumes extends Readonly<Record<Bus, number>> {
  readonly on: boolean;
}

/** Something else has the word: a menu lies over the game, or the picture tells something terrible. */
export type Stillness = 'none' | 'paused' | 'hushed';

/** What is left of music and world then, and up to which pitch it can be heard. */
const LEFT: Readonly<Record<Stillness, Readonly<Record<Bus, readonly [gain: number, hertz: number]>>>> = {
  none: { music: [1, 20_000], world: [1, 20_000], ui: [1, 20_000] },
  paused: { music: [0.55, 900], world: [0.18, 600], ui: [1, 20_000] },
  // Its jaws and its heart are to be heard, so the world only makes room by itself.
  hushed: { music: [0.12, 400], world: [1, 20_000], ui: [1, 20_000] },
};
/** Seconds in which something changes softly: the time constant of an approach, not its end. */
const SOFTLY = 0.25;

/** A slider in the middle is meant to sound half as loud, not to have half the power. */
export const gainOf = (step: number): number => (Math.max(0, Math.min(LOUDEST, step)) / LOUDEST) ** 1.7;

interface Channel {
  readonly input: GainNode;
  readonly muffle: BiquadFilterNode;
  readonly level: GainNode;
}

/** Everything goes through here: three channels, one switch, and a limiter, so that a battle never crackles. */
export class Desk {
  readonly context: AudioContext;
  /** The switch. */
  readonly #out: GainNode;
  readonly #channels: Readonly<Record<Bus, Channel>>;
  readonly #duck: GainNode;
  /** Wind, rain and fire: under a great sound they step back a little. */
  readonly air: GainNode;
  #volumes: Volumes;
  #stillness: Stillness = 'none';

  constructor(context: AudioContext, volumes: Volumes) {
    this.context = context;
    this.#volumes = volumes;
    this.#out = context.createGain();
    this.#out.gain.value = 0;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -9;
    limiter.knee.value = 6;
    limiter.ratio.value = 14;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.2;
    limiter.connect(this.#out).connect(context.destination);
    this.#duck = context.createGain();
    this.#duck.connect(limiter);
    const channel = (target: AudioNode): Channel => {
      const [input, muffle, level] = [context.createGain(), context.createBiquadFilter(), context.createGain()];
      muffle.type = 'lowpass';
      muffle.frequency.value = 20_000;
      muffle.Q.value = 0.3;
      level.gain.value = 0;
      input.connect(muffle).connect(level).connect(target);
      return { input, muffle, level };
    };
    this.#channels = { music: channel(this.#duck), world: channel(limiter), ui: channel(limiter) };
    this.air = context.createGain();
    this.air.connect(this.#channels.world.input);
    this.#set();
  }

  input(bus: Bus): AudioNode {
    return this.#channels[bus].input;
  }

  set volumes(volumes: Volumes) {
    this.#volumes = volumes;
    this.#set();
  }

  set stillness(stillness: Stillness) {
    if (stillness === this.#stillness) return;
    this.#stillness = stillness;
    this.#set();
  }

  /** Something great has the word for so many seconds: the music makes room for it, and so do wind and fire. */
  duck(seconds: number): void {
    const now = this.context.currentTime;
    for (const [{ gain }, left] of [
      [this.#duck, 0.4],
      [this.air, 0.55],
    ] as const) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(left, now, 0.06);
      gain.setTargetAtTime(1, now + seconds, 0.6);
    }
  }

  #set(): void {
    const now = this.context.currentTime;
    this.#out.gain.setTargetAtTime(this.#volumes.on ? 1 : 0, now, 0.05);
    for (const [bus, { muffle, level }] of Object.entries(this.#channels) as [Bus, Channel][]) {
      const [left, hertz] = LEFT[this.#stillness][bus];
      level.gain.setTargetAtTime(gainOf(this.#volumes[bus]) * left, now, SOFTLY);
      muffle.frequency.setTargetAtTime(hertz, now, SOFTLY);
    }
  }
}
