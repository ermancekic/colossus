import { CUTS, type SoundName } from './cuts';
import type { Desk } from './desk';
import type { Library } from './library';
import { MIX } from './mix';

export type Piece = Extract<SoundName, `music/${string}`>;

/** They go round for as long as their reason does. */
const ROUNDS: ReadonlySet<Piece> = new Set<Piece>(['music/battle', 'music/battle-2', 'music/wyrm', 'music/frost']);
export const goesRound = (piece: Piece): boolean => ROUNDS.has(piece);

interface Playing {
  readonly source: AudioBufferSourceNode;
  readonly gain: GainNode;
}

/** Plays one piece of music at a time, and lets one go into the other. */
export class Deck {
  readonly #desk: Desk;
  readonly #library: Library;
  /** What was wanted last: it may still be on its way. */
  #piece: Piece | null = null;
  #playing: Playing | null = null;

  constructor(desk: Desk, library: Library) {
    this.#desk = desk;
    this.#library = library;
  }

  /** `null` once it has ended, or there is none. */
  get piece(): Piece | null {
    return this.#piece;
  }

  /** `over`: seconds until the one before has gone. False if the piece could not be fetched. */
  async play(piece: Piece, over: number): Promise<boolean> {
    if (piece === this.#piece) return true;
    this.#piece = piece;
    const buffer = await this.#library.load(piece);
    // Meanwhile something else may have been wanted.
    if (this.#piece !== piece) return true;
    this.#leave(over);
    if (!buffer) {
      this.#piece = null;
      return false;
    }
    const { context } = this.#desk;
    const [[start, length]] = CUTS[piece];
    const [source, gain] = [context.createBufferSource(), context.createGain()];
    source.buffer = buffer;
    if (goesRound(piece)) {
      source.loop = true;
      source.loopStart = start;
      source.loopEnd = start + length;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(MIX[piece].gain, context.currentTime + Math.min(over, 0.6));
    } else gain.gain.value = MIX[piece].gain;
    source.connect(gain).connect(this.#desk.input('music'));
    source.start(0, start);
    const playing = { source, gain };
    this.#playing = playing;
    source.onended = () => {
      gain.disconnect();
      if (this.#playing !== playing) return;
      this.#playing = null;
      if (this.#piece === piece) this.#piece = null;
    };
    return true;
  }

  stop(over: number): void {
    this.#piece = null;
    this.#leave(over);
  }

  /** Fetches what is going to be needed in a moment. */
  expect(piece: Piece): void {
    void this.#library.load(piece);
  }

  #leave(over: number): void {
    const playing = this.#playing;
    this.#playing = null;
    if (!playing) return;
    const { currentTime: now } = this.#desk.context;
    const { gain } = playing.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0, now, over / 4);
    playing.source.stop(now + 1.5 * over);
  }
}
