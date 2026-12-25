import { afterRunning } from '../../game/countdown';
import { Observable } from '../../game/observable';
import type { Event, Loss } from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';

export interface Words {
  /** Different words begin anew. */
  readonly key: number;
  /** Large. Without it the line stands for itself, small. */
  readonly title?: string;
  /** What it means, below. */
  readonly line?: string;
  /** Something terrible. */
  readonly dark?: boolean;
}

const SHOWN_MS = 5_500;
const SMALL_MS = 4_500;
/** What has waited longer than this is no news any more, unless it matters. */
const STALE_MS = 9_000;

/** Whoever is gone in one of these ways has not fallen to the attackers. */
const LEFT: ReadonlySet<Loss> = new Set(['gave_up', 'given', 'turned']);

/**
 * What deserves the whole sky for a few seconds: a new landscape, a redder
 * beast, death and triumph. One after the other, nothing takes the place of
 * something else.
 */
export class Sky {
  readonly words = new Observable<Words | null>(null);
  readonly #session: GameSession;
  #queue: { readonly words: Words; readonly until: number }[] = [];
  readonly #stop: () => void;
  #cancel: (() => void) | null = null;
  #open: 'all' | 'grave' | 'nothing' = 'nothing';
  #next = 0;
  /** Those of us who have fallen in the attack that is going on. */
  #fallen: string[] = [];
  /** The Wyrm was in it, and it is dead. */
  #wyrmSlain = false;

  constructor(session: GameSession) {
    this.#session = session;
    this.#stop = session.onEvents((events) => events.forEach(this.#take));
  }

  destroy(): void {
    this.#stop();
    this.#cancel?.();
  }

  /**
   * How much may be said now. `grave`: only what matters, because a card lies
   * below the belt that can fold for it. What is already being said may finish.
   */
  set open(open: 'all' | 'grave' | 'nothing') {
    if (open === this.#open) return;
    this.#open = open;
    this.#go();
  }

  /** `lasting`: worth telling however long it has to wait. */
  say(words: Omit<Words, 'key'>, lasting = true): void {
    const until = lasting ? Infinity : performance.now() + STALE_MS;
    this.#queue.push({ words: { ...words, key: this.#next++ }, until });
    this.#go();
  }

  #go(): void {
    if (this.#open === 'nothing' || this.words.get()) return;
    const now = performance.now();
    this.#queue = this.#queue.filter(({ until }) => until >= now);
    const at = this.#queue.findIndex(({ until }) => this.#open === 'all' || until === Infinity);
    if (at < 0) return;
    const { words } = this.#queue[at]!;
    this.#queue.splice(at, 1);
    this.words.set(words);
    this.#cancel = afterRunning(this.#session, words.title ? SHOWN_MS : SMALL_MS, () => {
      this.words.set(null);
      this.#go();
    });
  }

  #take = (event: Event): void => {
    const beast = this.#session.beastName;
    switch (event.ev) {
      case 'red_rises':
        return this.say({ title: t.red.stages[event.stage]!, line: t.events.red_rises([event], beast), dark: true });
      case 'devoured':
        return this.say({ title: event.name, line: t.events.devoured([event], beast), dark: true });
      case 'aftermath':
        if (event.what === 'giants_answer') this.say(t.sky.giants);
        return;
      case 'buried':
        return this.say({ line: t.events.buried([event], beast) }, false);
      case 'foes_slain':
        if (event.kind === 'wyrm') {
          this.#wyrmSlain = true;
          this.say(t.sky.wyrm);
        }
        return;
      case 'raid_begins':
        this.#fallen = [];
        this.#wyrmSlain = false;
        return;
      case 'person_lost':
        if (!LEFT.has(event.loss)) this.#fallen.push(event.name);
        return;
      case 'raid_ends': {
        // Whoever loads a journey in the middle of a fight has not heard all the names.
        const lost = this.#fallen.length === event.killed ? this.#fallen : event.killed;
        // Nothing is bigger than the end of the Wyrm. Only our dead are still to be named.
        if (this.#wyrmSlain)
          return event.killed > 0 ? this.say({ line: t.sky.toll({ slain: 0, stolen: 0 }, lost) }) : undefined;
        return this.say({ title: t.sky.raidOver, line: t.sky.toll(event, lost) });
      }
    }
  };
}
