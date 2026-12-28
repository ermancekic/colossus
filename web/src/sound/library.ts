import type { SoundName } from './cuts';

const FOLDER = `${import.meta.env.BASE_URL}sound/`;
/** Samples a second for everything but music: nobody misses the rest, and it needs a third less memory. */
const RATE = 32_000;
/** Bytes of decoded sound that are kept. What has not been heard for longest goes first. */
const ROOM = 170 * 2 ** 20;
/** What did not come is asked for again after this long. */
const AGAIN_MS = 20_000;

const sizeOf = ({ length, numberOfChannels }: AudioBuffer) => 4 * length * numberOfChannels;

/** Fetches sounds when they are needed for the first time, and forgets those nobody has needed for long. */
export class Library {
  readonly #context: BaseAudioContext;
  readonly #small: BaseAudioContext;
  /** The one used last comes last. */
  readonly #kept = new Map<SoundName, AudioBuffer>();
  readonly #coming = new Map<SoundName, Promise<AudioBuffer | null>>();
  readonly #failed = new Map<SoundName, number>();
  #size = 0;

  constructor(context: BaseAudioContext) {
    this.#context = context;
    this.#small = new OfflineAudioContext(1, 1, RATE);
  }

  /** What is here already. */
  get(name: SoundName): AudioBuffer | null {
    const buffer = this.#kept.get(name);
    if (!buffer) return null;
    this.#kept.delete(name);
    this.#kept.set(name, buffer);
    return buffer;
  }

  /** `null` if there is none: the game goes on without it. */
  load(name: SoundName): Promise<AudioBuffer | null> {
    const here = this.get(name);
    if (here) return Promise.resolve(here);
    if (performance.now() - (this.#failed.get(name) ?? -Infinity) < AGAIN_MS) return Promise.resolve(null);
    let coming = this.#coming.get(name);
    if (!coming) {
      coming = this.#fetch(name).finally(() => this.#coming.delete(name));
      this.#coming.set(name, coming);
    }
    return coming;
  }

  async #fetch(name: SoundName): Promise<AudioBuffer | null> {
    try {
      const response = await fetch(`${FOLDER}${name}.mp3`);
      if (!response.ok) throw new Error(response.statusText);
      const reader = name.startsWith('music/') ? this.#context : this.#small;
      const buffer = await reader.decodeAudioData(await response.arrayBuffer());
      this.#keep(name, buffer);
      return buffer;
    } catch {
      this.#failed.set(name, performance.now());
      return null;
    }
  }

  #keep(name: SoundName, buffer: AudioBuffer): void {
    this.#kept.set(name, buffer);
    this.#size += sizeOf(buffer);
    for (const [other, old] of this.#kept) {
      if (this.#size <= ROOM || other === name) return;
      this.#kept.delete(other);
      this.#size -= sizeOf(old);
    }
  }
}
