import { CUTS, type SoundName } from './cuts';
import type { Desk } from './desk';
import type { Library } from './library';
import { MIX } from './mix';

/** What can be heard all the time, and how loud right now, 0..1. */
export type Levels = Partial<Record<Extract<SoundName, `air/${string}`>, number>>;
type AirName = keyof Levels;

/** Quieter than this is silence. */
const LEAST = 0.004;
/** Seconds after which something silent is put away. */
const PATIENCE = 4;

interface Air {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
  level: number;
  /** When it has fallen silent. */
  since: number;
}

/** Wind, rain, fire and voices that go round without an end, each as loud as the picture wants it. */
export class Airs {
  readonly #desk: Desk;
  readonly #library: Library;
  readonly #airs = new Map<AirName, Air>();

  constructor(desk: Desk, library: Library) {
    this.#desk = desk;
    this.#library = library;
  }

  /** Whatever is not named falls silent. `softly`: seconds, see `SOFTLY` in desk.ts. */
  set(levels: Levels, softly = 0.8): void {
    const { currentTime: now } = this.#desk.context;
    for (const [name, level] of Object.entries(levels) as [AirName, number][])
      if (level > LEAST && !this.#airs.has(name)) this.#begin(name);
    for (const [name, air] of this.#airs) {
      const level = levels[name] ?? 0;
      const quiet = level <= LEAST;
      if (!quiet) air.since = now;
      else if (now - air.since > PATIENCE) {
        air.source.stop();
        air.gain.disconnect();
        this.#airs.delete(name);
        continue;
      }
      if (Math.abs(level - air.level) < (quiet ? LEAST : 0.02)) continue;
      air.level = quiet ? 0 : level;
      air.gain.gain.setTargetAtTime(air.level * MIX[name].gain, now, softly);
    }
  }

  #begin(name: AirName): void {
    const buffer = this.#library.get(name);
    if (!buffer) return void this.#library.load(name);
    const { context } = this.#desk;
    const [[start, length]] = CUTS[name];
    const [source, gain] = [context.createBufferSource(), context.createGain()];
    source.buffer = buffer;
    source.loop = true;
    source.loopStart = start;
    source.loopEnd = start + length;
    gain.gain.value = 0;
    source.connect(gain).connect(this.#desk.input('world'));
    // Two journeys do not begin with the same breath of wind.
    source.start(0, start + Math.random() * length);
    this.#airs.set(name, { source, gain, level: 0, since: context.currentTime });
  }
}
