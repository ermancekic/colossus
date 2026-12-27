import type { Event } from '../../generated/types';
import type { GameSession, Speed } from '../../sim/contract';
import { inDanger, isTelling } from './danger';
import { isLoose } from './worries';

/** What nobody should have to face, or read, at triple speed. */
const BEGINS: ReadonlySet<Event['ev']> = new Set<Event['ev']>([
  'raid_coming',
  'hounds_coming',
  'demands_life',
  'encounter_opens',
  'hushed_wake',
  'ringer_wakes',
  'dry_rise',
  'wood_calls',
  'swims',
]);
/** Rain does no harm, and whoever has built low is as fast as before in a storm. */
const slowsDown = (event: Event): boolean =>
  BEGINS.has(event.ev) ||
  (event.ev === 'weather_begins' && event.kind === 'storm') ||
  (event.ev === 'deep_begins' && event.over > 0);

/**
 * How fast the time runs: what the player chooses, the pause, and the caution
 * that slows it down when danger or a decision comes. It goes on as before only
 * when nothing dangerous and nothing undecided is left.
 */
export class Tempo {
  readonly #session: GameSession;
  readonly #stop: readonly (() => void)[];
  /** The speed to go back to once all is quiet. */
  #before: Speed | null = null;
  /** The summary already knows of what has just begun. */
  #known = true;
  #resumeAt: Speed = 1;
  #reading = false;

  constructor(session: GameSession, cautious: () => boolean) {
    this.#session = session;
    this.#stop = [
      session.onEvents((events) => {
        const speed = session.speed.get();
        if (speed <= 1 || !cautious() || !events.some(slowsDown)) return;
        this.#before = speed;
        this.#known = false;
        session.setSpeed(1);
      }),
      session.hud.subscribe(() => {
        this.#known = true;
        this.#goOn();
      }),
      session.speed.subscribe(() => this.#goOn()),
    ];
  }

  destroy(): void {
    for (const stop of this.#stop) stop();
  }

  /** The player is being told how something ended. */
  set reading(reading: boolean) {
    this.#reading = reading;
    this.#goOn();
  }

  choose(speed: Speed): void {
    this.#before = null;
    this.#session.setSpeed(speed);
  }

  togglePause(): void {
    const speed = this.#session.speed.get();
    if (speed !== 0) this.#resumeAt = speed;
    this.#session.setSpeed(speed === 0 ? this.#resumeAt : 0);
  }

  #goOn(): void {
    const hud = this.#session.hud.get();
    if (this.#before === null || !this.#known || this.#reading) return;
    if (inDanger(hud) || isTelling(hud) || isLoose(hud)) return;
    // Not while it is paused. It is looked at again when the time goes on.
    if (this.#session.speed.get() !== 1) return;
    const speed = this.#before;
    this.#before = null;
    this.#session.setSpeed(speed);
  }
}
