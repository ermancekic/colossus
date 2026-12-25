import { Observable } from '../../game/observable';
import type { Event, Reject } from '../../generated/types';
import type { Selection } from '../../game/view-state';
import type { GameSession } from '../../sim/contract';
import type { IconName } from '../parts/Sprite';

export type Tone = 'plain' | 'good' | 'bad' | 'urgent';
type Kind = Event['ev'];

/**
 * How an event is shown. Events that are missing here show in the world or
 * elsewhere in the interface, or are the direct answer to a click.
 */
const SHOWN: Partial<Record<Kind, { icon: IconName; tone: Tone }>> = {
  beast_decides: { icon: 'mood', tone: 'plain' },
  healed: { icon: 'herbs', tone: 'good' },
  wish_granted: { icon: 'mood', tone: 'good' },
  wish_ignored: { icon: 'mood', tone: 'bad' },
  restless: { icon: 'warning', tone: 'bad' },
  shake_averted: { icon: 'mood', tone: 'good' },
  shake_ends: { icon: 'warning', tone: 'plain' },
  stores_full: { icon: 'weight', tone: 'bad' },
  site_empty: { icon: 'info', tone: 'plain' },
  building_done: { icon: 'check', tone: 'good' },
  building_damaged: { icon: 'repair', tone: 'bad' },
  building_repaired: { icon: 'repair', tone: 'good' },
  building_lost: { icon: 'demolish', tone: 'bad' },
  joined: { icon: 'people', tone: 'good' },
  turned_away: { icon: 'bed', tone: 'bad' },
  caught_up: { icon: 'people', tone: 'good' },
  person_lost: { icon: 'skull', tone: 'urgent' },
  fork_taken: { icon: 'fork', tone: 'plain' },
  frost_near: { icon: 'frost', tone: 'bad' },
  frost_here: { icon: 'frost', tone: 'urgent' },
  frost_gone: { icon: 'frost', tone: 'good' },
  bled: { icon: 'bleed', tone: 'plain' },
  goaded: { icon: 'goad', tone: 'plain' },
  offering_begins: { icon: 'offer', tone: 'plain' },
  offering_broken: { icon: 'offer', tone: 'plain' },
  offering_made: { icon: 'altar', tone: 'plain' },
  red_falls: { icon: 'red', tone: 'good' },
  hounds_coming: { icon: 'hound', tone: 'urgent' },
  hounds_gone: { icon: 'hound', tone: 'good' },
  hound_crushed: { icon: 'stomp', tone: 'good' },
  travellers_torn: { icon: 'skull', tone: 'bad' },
  scout_gone: { icon: 'reaver', tone: 'plain' },
  bitten: { icon: 'wound', tone: 'bad' },
  foes_flee: { icon: 'fast', tone: 'good' },
  foes_slain: { icon: 'wyrm', tone: 'good' },
  raid_ends: { icon: 'blade', tone: 'plain' },
  loot_won: { icon: 'loot', tone: 'good' },
  robbed: { icon: 'loot', tone: 'bad' },
  wounded: { icon: 'wounded', tone: 'bad' },
  tended: { icon: 'herbs', tone: 'good' },
  harpooned: { icon: 'cart', tone: 'urgent' },
  chain_cut: { icon: 'cart', tone: 'good' },
  boulder_hits: { icon: 'troll', tone: 'bad' },
  troll_fed: { icon: 'troll', tone: 'good' },
  fire_breaks_out: { icon: 'fire', tone: 'urgent' },
  fire_out: { icon: 'fire', tone: 'good' },
  burnt_down: { icon: 'fire', tone: 'bad' },
  buried: { icon: 'grave', tone: 'plain' },
  unburied: { icon: 'crow', tone: 'bad' },
  encounter_ahead: { icon: 'tale', tone: 'plain' },
  encounter_ends: { icon: 'tale', tone: 'plain' },
  aftermath: { icon: 'tale', tone: 'urgent' },
};

interface Shown {
  readonly key: number;
  readonly icon: IconName;
  readonly tone: Tone;
}
export type Message = Shown &
  (
    | { readonly events: readonly Event[] }
    /** Why the last command was refused. */
    | { readonly reject: Reject }
  );

/** Each of these is told for itself. */
const ALONE: ReadonlySet<Kind> = new Set([
  'fork_taken',
  'beast_decides',
  'shake_ends',
  'offering_begins',
  'offering_broken',
  'offering_made',
  'red_falls',
  'raid_ends',
  'loot_won',
  'buried',
  'unburied',
  'encounter_ends',
  'aftermath',
]);

const KEPT = 4;
/** Events of the same kind within this time become one message. */
const JOIN_MS = 5_000;
const STAY_MS: Record<Tone, number> = { plain: 9_000, good: 9_000, bad: 14_000, urgent: 18_000 };

/** The latest messages, oldest first. */
export class Messages {
  readonly list = new Observable<readonly Message[]>([]);
  readonly #timers = new Map<number, ReturnType<typeof setTimeout>>();
  readonly #touched = new Map<number, number>();
  readonly #stop: () => void;
  #next = 0;

  constructor(session: GameSession) {
    this.#stop = session.onEvents((events) => events.forEach(this.#take));
  }

  refuse(reject: Reject): void {
    this.list.update((list) => list.filter((message) => !('reject' in message)));
    this.#add({ key: this.#next++, icon: 'info', tone: 'bad', reject });
  }

  destroy(): void {
    this.#stop();
    for (const timer of this.#timers.values()) clearTimeout(timer);
  }

  #take = (event: Event): void => {
    const look = SHOWN[event.ev];
    if (!look) return;
    // A decision of ours has a card of its own, and only one of the slain is worth a line.
    if (event.ev === 'encounter_ends' && !event.by_itself) return;
    if (event.ev === 'foes_slain' && event.kind !== 'wyrm') return;
    const now = performance.now();
    const open = this.list
      .get()
      .find(
        (message) =>
          'events' in message && joins(message.events[0]!, event) && now - this.#touched.get(message.key)! < JOIN_MS,
      );
    if (open && 'events' in open) {
      const joined = { ...open, events: [...open.events, event] };
      this.list.update((list) => list.map((message) => (message === open ? joined : message)));
      this.#keep(joined);
    } else this.#add({ key: this.#next++, ...look, events: [event] });
  };

  #add(message: Message): void {
    this.list.update((list) => [...list, message].slice(-KEPT));
    this.#keep(message);
  }

  /** Starts the time the message stays on screen anew. */
  #keep({ key, tone }: Message): void {
    this.#touched.set(key, performance.now());
    clearTimeout(this.#timers.get(key));
    const forget = () => {
      this.#timers.delete(key);
      this.#touched.delete(key);
      this.list.update((list) => list.filter((message) => message.key !== key));
    };
    this.#timers.set(key, setTimeout(forget, STAY_MS[tone]));
  }
}

/** Only losses of the same kind fit into one sentence. */
function joins(first: Event, next: Event): boolean {
  if (first.ev !== next.ev) return false;
  if (first.ev === 'person_lost' && next.ev === 'person_lost') return first.loss === next.loss;
  return !ALONE.has(first.ev);
}

/** What a message is about, if it can still be shown. */
export function subjectOf(message: Message): Selection | null {
  const event = 'events' in message ? message.events.at(-1)! : null;
  if (!event) return null;
  switch (event.ev) {
    case 'building_done':
    case 'building_damaged':
    case 'building_repaired':
    case 'fire_breaks_out':
    case 'fire_out':
      return { type: 'building', id: event.id };
    case 'bitten':
    case 'wounded':
    case 'tended':
    case 'offering_begins':
      return { type: 'resident', id: event.resident };
    case 'restless':
    case 'beast_decides':
    case 'wish_ignored':
      return { type: 'beast' };
    default:
      return null;
  }
}
