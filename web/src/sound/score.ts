/** Which music comes when. The rules are plain functions, the conductor only counts the time. */
import type { Biome } from '../generated/types';
import type { Shot } from '../game/view-state';
import { goesRound, type Deck, type Piece } from './deck';

/** All that the music wants to know about a journey. */
export interface Plot {
  readonly shot: Shot;
  /** `dies`: the end has begun, and nothing may be heard over it. */
  readonly outcome: 'arrived' | 'lost' | 'dies' | null;
  /** Counts the stretches, so that the same land twice is two times. */
  readonly leg: number;
  readonly biome: Biome;
  /** The last stretch, with the light of the valley ahead. */
  readonly last: boolean;
  readonly night: boolean;
  /** How red the beast is, 0..3. */
  readonly stage: number;
  readonly fight: boolean;
  readonly wyrm: boolean;
  /** Those are here whom nobody should fight. */
  readonly dread: boolean;
  /** Something is announced, and will be here soon. */
  readonly coming: 'fight' | 'wyrm' | null;
  /** Seconds the frost is behind us. */
  readonly frost: number;
  /** All sit around the fire, and somebody tells a story. */
  readonly circle: boolean;
}

/** Seconds of lead below which the frost has its own music, and above which it loses it again. */
const CHASED = { from: 20, until: 32 } as const;

/** What cannot wait. */
export function urgentPiece(plot: Plot, now: Piece | null): Piece | null {
  if (plot.wyrm) return 'music/wyrm';
  if (plot.fight) return 'music/battle';
  if (plot.dread) return 'music/frost';
  const limit = now === 'music/frost' ? CHASED.until : CHASED.from;
  return plot.frost < limit ? 'music/frost' : null;
}

/** Where one is for longest there are two pieces, and they take turns. */
const SECOND: Partial<Record<Piece, Piece>> = {
  'music/meadow': 'music/meadow-2',
  'music/highland': 'music/highland-2',
  'music/night': 'music/night-2',
  'music/battle': 'music/battle-2',
};
/** `played`: everything on this journey so far. */
export function inTurn(piece: Piece, played: readonly Piece[]): Piece {
  const second = SECOND[piece];
  return second && played.findLast((one) => one === piece || one === second) === piece ? second : piece;
}

const NIGHTS: readonly (Piece | undefined)[] = ['music/night', 'music/night-2'];

/** What goes with the way while nothing happens. `played`: as above. */
export function calmPiece(plot: Plot, played: readonly Piece[]): Piece {
  const before = played.at(-1);
  if (plot.shot === 'title') return 'music/title';
  if (plot.stage > 0) return `music/red-${Math.min(3, plot.stage) as 1 | 2 | 3}`;
  if (plot.last && before !== 'music/last') return 'music/last';
  // By night the lands sound less like themselves, and more like a town with its lamps lit.
  const night = plot.night && !NIGHTS.includes(before);
  return inTurn(night ? 'music/night' : `music/${plot.biome}`, played);
}

/** Seconds of rest between two calm pieces, in which only the land is heard. */
const REST = { least: 50, more: 45, title: 7, first: 1.5, begun: 12, after: 13 } as const;
/** Seconds an urgent piece goes on when its reason is gone: often the next one is already on the rope. */
const LINGERS = 4;
/** The frost can be close for minutes. Its music may not. */
const LONGEST_CHASE = 75;
const CHASE_AGAIN = 80;
/** Seconds of silence after a piece that could not be fetched. */
const GIVES_UP = 20;

export class Conductor {
  readonly #deck: Pick<Deck, 'piece' | 'play' | 'stop' | 'expect'>;
  readonly #random: () => number;
  /** Everything on this journey, and what the last calm piece was chosen for. */
  readonly #played: Piece[] = [];
  #place = '';
  #rest: number = REST.first;
  #lingers = 0;
  #told: Plot['outcome'] | 'begin' = null;
  #circle = false;
  /** Seconds the music of the frost has lasted, negative while it has to be silent. */
  #chase = 0;
  /** Seconds until it is worth asking again: something could not be fetched. */
  #lost = 0;
  #silent = false;

  constructor(deck: Pick<Deck, 'piece' | 'play' | 'stop' | 'expect'>, random: () => number = Math.random) {
    this.#deck = deck;
    this.#random = random;
  }

  /** Call a few times a second. `null`: nobody wants to hear any. It begins anew once somebody does. */
  update(plot: Plot | null, seconds: number): void {
    if (!plot && !this.#silent) this.reset();
    this.#silent = !plot;
    if (!plot) return;
    const deck = this.#deck;
    this.#lost = Math.max(0, this.#lost - seconds);
    if (this.#lost > 0) return;
    if (plot.outcome) return this.#end(plot.outcome);
    if (this.#told !== 'begin') this.#told = null;
    if (plot.shot === 'opening') {
      if (this.#told !== 'begin') this.#ask('music/begin', 1.2);
      this.#told = 'begin';
      this.#rest = REST.first;
      return;
    }
    if (plot.coming) deck.expect(plot.coming === 'wyrm' ? 'music/wyrm' : inTurn('music/battle', this.#played));

    const now = deck.piece;
    const urgent = this.#allowed(urgentPiece(plot, now), seconds);
    if (urgent) {
      this.#lingers = LINGERS;
      // One fight has one piece, however long it lasts.
      if (now === urgent || (now && now === SECOND[urgent])) return;
      return this.#play(inTurn(urgent, this.#played), urgent === 'music/frost' ? 3 : 1);
    }
    if (now && goesRound(now)) {
      this.#lingers -= seconds;
      if (this.#lingers > 0) return;
      deck.stop(6);
      this.#rest = REST.after;
      return;
    }
    this.#calm(plot, seconds);
  }

  /** Nothing of the last journey goes on. */
  reset(): void {
    this.#deck.stop(1.6);
    this.#played.length = 0;
    this.#place = '';
    this.#rest = REST.first;
    this.#told = null;
    this.#circle = false;
    this.#chase = this.#lingers = this.#lost = 0;
  }

  #calm(plot: Plot, seconds: number): void {
    const deck = this.#deck;
    const place = `${plot.shot === 'title'} ${plot.leg} ${plot.stage}`;
    if (place !== this.#place) {
      const first = this.#place === '';
      this.#place = place;
      // The land that begins says its name first.
      if (deck.piece && deck.piece !== 'music/begin') deck.stop(4);
      if (!first) this.#rest = REST.first + 2;
    }
    if (plot.circle && !this.#circle && plot.stage === 0) {
      this.#ask('music/fire', 3);
      this.#circle = true;
      return;
    }
    this.#circle = plot.circle;
    if (deck.piece) {
      const short = plot.shot === 'title' ? REST.title : deck.piece === 'music/begin' ? REST.begun : null;
      this.#rest = short ?? REST.least + REST.more * this.#random();
      return;
    }
    this.#rest -= seconds;
    if (this.#rest > 0) return;
    this.#play(calmPiece(plot, this.#played), 2);
  }

  #play(piece: Piece, over: number): void {
    this.#played.push(piece);
    this.#ask(piece, over);
  }

  /** What cannot be fetched has not been played either, and is left alone for a while. */
  #ask(piece: Piece, over: number): void {
    void this.#deck.play(piece, over).then((begins) => {
      if (begins) return;
      const last = this.#played.lastIndexOf(piece);
      if (last >= 0) this.#played.splice(last, 1);
      this.#lost = GIVES_UP;
    });
  }

  #allowed(piece: Piece | null, seconds: number): Piece | null {
    if (piece !== 'music/frost') {
      this.#chase = this.#chase < 0 ? Math.min(0, this.#chase + seconds) : 0;
      return piece;
    }
    this.#chase += seconds;
    if (this.#chase > LONGEST_CHASE) this.#chase = -CHASE_AGAIN;
    return this.#chase < 0 ? null : piece;
  }

  #end(outcome: 'arrived' | 'lost' | 'dies'): void {
    if (this.#told === outcome) return;
    this.#told = outcome;
    if (outcome === 'dies') return this.#deck.stop(1.6);
    this.#ask(outcome === 'arrived' ? 'music/arrival' : 'music/defeat', 2.5);
  }
}
