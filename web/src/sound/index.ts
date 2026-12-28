import { Airs, type Levels } from './airs';
import { CUTS, type SoundName } from './cuts';
import { Deck } from './deck';
import { type Bus, Desk, type Stillness, type Volumes } from './desk';
import { Library } from './library';
import { MIX } from './mix';

export type { Levels } from './airs';
export type { SoundName } from './cuts';
export { LOUDEST, type Bus, type Stillness, type Volumes } from './desk';

/** How a sound is meant this time. */
export interface How {
  /** -1 at the left edge of the picture, 1 at the right one. Beyond it is further away. */
  readonly side?: number;
  readonly gain?: number;
  /** Seconds until it begins. */
  readonly after?: number;
  /** Faster and higher, or slower and lower. */
  readonly rate?: number;
}

/** Milliseconds after which a sound that had to be fetched first comes too late for what it belongs to. */
const TOO_LATE = 350;
/** Whatever is longer than this may come a little later. */
const LONG = 2.5;
/** So much of the way to one ear a sound at the edge of the picture goes. */
const WIDTH = 0.45;

interface Heard {
  last: number;
  take: number;
  sounding: number;
}

/** What is there once somebody has touched the page: before that no browser lets it make a sound. */
interface Stage {
  readonly desk: Desk;
  readonly library: Library;
  readonly airs: Airs;
  readonly deck: Deck;
}

/** Everything that can be heard. Until the first click or key it is silent, and nothing is fetched. */
class Sounds {
  #stage: Stage | null = null;
  #volumes: Volumes = { music: 0, world: 0, ui: 0, on: false };
  #stillness: Stillness = 'none';
  readonly #heard = new Map<SoundName, Heard>();
  readonly #waiting: (() => void)[] = [];

  constructor() {
    // The rules are tested without a browser.
    if (typeof window === 'undefined' || typeof AudioContext === 'undefined') return;
    for (const type of ['pointerdown', 'keydown'] as const)
      window.addEventListener(type, this.#wake, { capture: true });
    document.addEventListener('visibilitychange', this.#sleep);
  }

  /** One sound, once. Does nothing while it is switched off, or has been heard too often just now. */
  play(name: SoundName, how: How = {}): void {
    const { bus, every, most } = MIX[name];
    if (!this.#stage || !this.hears(bus) || document.hidden) return;
    const now = performance.now();
    const heard = this.#heard.get(name) ?? { last: -Infinity, take: -1, sounding: 0 };
    this.#heard.set(name, heard);
    if (now - heard.last < every || heard.sounding >= most) return;
    heard.last = now;
    const { library } = this.#stage;
    const buffer = library.get(name);
    if (buffer) return this.#sound(name, buffer, heard, how);
    const patience = CUTS[name][0][1] > LONG ? 5 * TOO_LATE : TOO_LATE;
    void library.load(name).then((late) => {
      if (late && performance.now() - now < patience) this.#sound(name, late, heard, how);
    });
  }

  /** Whether anything on this way can be heard at all. What cannot is neither fetched nor played. */
  hears(bus: Bus): boolean {
    return this.#volumes.on && this.#volumes[bus] > 0;
  }

  /** What is to be heard all the time right now, 0..1 each. Whatever is not named falls silent. */
  airs(levels: Levels, softly?: number): void {
    this.#stage?.airs.set(this.hears('world') ? levels : {}, softly);
  }

  /** Fetches what is going to be needed soon. */
  expect(...names: readonly SoundName[]): void {
    for (const name of names) if (this.hears(MIX[name].bus)) void this.#stage?.library.load(name);
  }

  /** The music, once there can be any. Returns what takes the wish back. */
  whenAwake(tell: (deck: Deck) => void): () => void {
    let wanted = true;
    const begin = () => {
      if (wanted) tell(this.#stage!.deck);
    };
    if (this.#stage) begin();
    else this.#waiting.push(begin);
    return () => (wanted = false);
  }

  set volumes(volumes: Volumes) {
    this.#volumes = volumes;
    if (this.#stage) this.#stage.desk.volumes = volumes;
  }

  set stillness(stillness: Stillness) {
    this.#stillness = stillness;
    if (this.#stage) this.#stage.desk.stillness = stillness;
  }

  #sound(name: SoundName, buffer: AudioBuffer, heard: Heard, { side = 0, gain = 1, after = 0, rate = 1 }: How): void {
    const { desk } = this.#stage!;
    const { context } = desk;
    const cuts: readonly (readonly [number, number])[] = CUTS[name];
    // Never the same one twice in a row.
    const step = cuts.length > 1 ? 1 + Math.floor(Math.random() * (cuts.length - 1)) : 0;
    heard.take = (Math.max(0, heard.take) + step) % cuts.length;
    const [start, length] = cuts[heard.take]!;
    const { bus, varies, ducks, gain: level, rate: pitch } = MIX[name];
    const [source, volume, pan] = [context.createBufferSource(), context.createGain(), context.createStereoPanner()];
    source.buffer = buffer;
    source.playbackRate.value = rate * pitch * (1 + varies * (2 * Math.random() - 1));
    const beyond = Math.max(0, Math.abs(side) - 1);
    volume.gain.value = (gain * level * (0.85 + 0.33 * Math.random())) / (1 + 1.6 * beyond);
    pan.pan.value = WIDTH * Math.max(-1, Math.min(1, side));
    source.connect(volume).connect(pan).connect(desk.input(bus));
    source.start(context.currentTime + after, start, length);
    heard.sounding++;
    source.onended = () => {
      heard.sounding--;
      pan.disconnect();
    };
    if (ducks) desk.duck(Math.min(length, 4));
  }

  readonly #wake = () => {
    if (!this.#stage) {
      const context = new AudioContext({ latencyHint: 'interactive' });
      const desk = new Desk(context, this.#volumes);
      desk.stillness = this.#stillness;
      const library = new Library(context);
      this.#stage = { desk, library, airs: new Airs(desk, library), deck: new Deck(desk, library) };
      for (const begin of this.#waiting.splice(0)) begin();
      this.expect('ui/tap', 'ui/open', 'ui/close');
    }
    const { context } = this.#stage.desk;
    if (context.state !== 'running' && !document.hidden) void context.resume();
  };

  /** Whoever looks at something else does not want to hear us. */
  readonly #sleep = () => {
    if (!this.#stage) return;
    const { context } = this.#stage.desk;
    void (document.hidden ? context.suspend() : context.resume());
  };
}

export const sounds = new Sounds();
