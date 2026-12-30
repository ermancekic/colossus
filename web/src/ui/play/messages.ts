import { afterRunning } from '../../game/countdown';
import { Observable } from '../../game/observable';
import type { Aftermath, AlertCode, Event, Gauge, Hud, Reject } from '../../generated/types';
import type { Selection } from '../../game/view-state';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { sounds } from '../../sound';
import type { IconName } from '../parts/Sprite';
import { inDanger } from './danger';
import { WARNS } from './Land';
import { FALLEN } from './sky';
import type { Worry } from './worries';

export type Tone = 'plain' | 'good' | 'bad' | 'urgent';
type Kind = Event['ev'];
type Of<K extends Kind> = Extract<Event, { ev: K }>;

interface Look {
  readonly icon: IconName;
  readonly tone: Tone;
  /** Nice to know. It makes room for everything else and is not told while there is danger. */
  readonly trivial?: boolean;
  /** The warning that says the same for as long as it lasts. */
  readonly alert?: AlertCode;
  /** No other event of the same kind joins it. */
  readonly own?: boolean;
  /** Milliseconds it stays, where that is not up to its tone. */
  readonly stays?: number;
}

/** How an event is shown. `null`: something else tells of it, and a message would only repeat that. */
const LOOKS: Record<Kind, Look | null> = {
  beast_decides: { icon: 'mood', tone: 'plain', trivial: true, own: true },
  healed: { icon: 'herbs', tone: 'good', trivial: true },
  wish_granted: { icon: 'mood', tone: 'good', trivial: true },
  wish_ignored: { icon: 'mood', tone: 'bad' },
  restless: { icon: 'warning', tone: 'bad', alert: 'beast_angry' },
  shake_averted: { icon: 'mood', tone: 'good' },
  shake_ends: { icon: 'warning', tone: 'plain', own: true },
  stores_full: { icon: 'weight', tone: 'bad', alert: 'stores_full' },
  site_empty: { icon: 'info', tone: 'plain', trivial: true },
  building_done: { icon: 'check', tone: 'good' },
  bonded: { icon: 'health', tone: 'good', own: true },
  building_improved: { icon: 'check', tone: 'good' },
  building_damaged: { icon: 'repair', tone: 'bad' },
  building_repaired: { icon: 'repair', tone: 'good', trivial: true },
  building_lost: { icon: 'demolish', tone: 'plain' },
  joined: { icon: 'people', tone: 'good' },
  turned_away: { icon: 'bed', tone: 'bad' },
  caught_up: { icon: 'people', tone: 'good', trivial: true },
  person_lost: { icon: 'skull', tone: 'urgent' },
  fork_taken: { icon: 'fork', tone: 'plain', trivial: true, own: true },
  frost_near: { icon: 'frost', tone: 'bad', alert: 'frost_near' },
  frost_here: { icon: 'frost', tone: 'urgent', alert: 'frost_near' },
  frost_gone: { icon: 'frost', tone: 'good', trivial: true },
  frost_shies: { icon: 'frost', tone: 'good' },
  more_coming: { icon: 'reaver', tone: 'urgent' },
  burnt_for_road: { icon: 'fire', tone: 'bad' },
  foes_burnt: { icon: 'fire', tone: 'good' },
  bled: { icon: 'bleed', tone: 'plain' },
  goaded: { icon: 'goad', tone: 'plain' },
  // As long as the way to the altar takes.
  offering_begins: { icon: 'offer', tone: 'plain', own: true, stays: 21_000 },
  offering_broken: { icon: 'offer', tone: 'plain', own: true },
  offering_made: { icon: 'altar', tone: 'plain', own: true },
  red_falls: { icon: 'red', tone: 'good', own: true },
  hounds_coming: { icon: 'hound', tone: 'urgent' },
  hounds_gone: { icon: 'hound', tone: 'good' },
  hound_crushed: { icon: 'hound', tone: 'good' },
  travellers_torn: { icon: 'skull', tone: 'bad' },
  scout_gone: { icon: 'reaver', tone: 'plain' },
  bitten: { icon: 'wound', tone: 'bad' },
  foes_flee: { icon: 'fast', tone: 'good' },
  // The sky says so.
  wyrm_leaves: null,
  loot_won: { icon: 'loot', tone: 'good', own: true },
  robbed: { icon: 'loot', tone: 'bad' },
  wounded: { icon: 'wounded', tone: 'bad', alert: 'wounded' },
  tended: { icon: 'herbs', tone: 'good', trivial: true },
  harpooned: { icon: 'cart', tone: 'urgent', alert: 'chained' },
  chain_cut: { icon: 'cart', tone: 'good' },
  boulder_hits: { icon: 'troll', tone: 'bad' },
  troll_fed: { icon: 'troll', tone: 'good' },
  fire_breaks_out: { icon: 'fire', tone: 'urgent', alert: 'fire' },
  fire_out: { icon: 'fire', tone: 'good' },
  burnt_down: { icon: 'fire', tone: 'bad' },
  unburied: { icon: 'crow', tone: 'bad', alert: 'unburied', own: true },
  encounter_ahead: { icon: 'tale', tone: 'plain', trivial: true },
  encounter_missed: { icon: 'tale', tone: 'plain', own: true },
  encounter_ends: { icon: 'tale', tone: 'plain', own: true },
  aftermath: { icon: 'tale', tone: 'urgent', own: true },
  land_left: { icon: 'people', tone: 'good', own: true },
  sleepwalker_comes: { icon: 'hushed', tone: 'plain', trivial: true, own: true },
  city_empty: { icon: 'ruins', tone: 'good' },
  child_awake: { icon: 'people', tone: 'good' },
  fell_ill: { icon: 'ill', tone: 'bad' },
  cured: { icon: 'ill', tone: 'good', trivial: true },
  fever_over: { icon: 'check', tone: 'good', own: true },
  blanket_folded: { icon: 'ill', tone: 'urgent', own: true },
  met_again: { icon: 'people', tone: 'plain', own: true },
  cough_left: { icon: 'people', tone: 'plain', own: true },
  frost_goes_around: { icon: 'frost', tone: 'good' },
  fainted: { icon: 'heat', tone: 'bad' },
  dry_drinks: { icon: 'dry', tone: 'bad' },
  dry_crumbles: { icon: 'dry', tone: 'good' },
  storm_bares: { icon: 'sandstorm', tone: 'good' },
  mirage_fades: { icon: 'heat', tone: 'plain', own: true },
  cap_bursts: { icon: 'bloom', tone: 'bad' },
  host_bursts: { icon: 'host', tone: 'bad' },
  blooms: { icon: 'bloom', tone: 'bad' },
  caps_die: { icon: 'fungal', tone: 'good' },
  wood_calls: { icon: 'bloom', tone: 'urgent', alert: 'edge' },
  torn_away: { icon: 'bloom', tone: 'urgent' },
  called_back: { icon: 'herbs', tone: 'good' },
  bloom_falls: { icon: 'bloom', tone: 'bad' },
  dead_gets_up: { icon: 'host', tone: 'urgent', own: true },
  friend_among_them: { icon: 'host', tone: 'plain', own: true },
  beast_dreams: { icon: 'mood', tone: 'plain', own: true },
  deep_begins: { icon: 'draft', tone: 'plain', own: true, alert: 'deep' },
  wave: { icon: 'sea', tone: 'bad', own: true },
  deep_ends: { icon: 'sea', tone: 'good', own: true },
  swims: { icon: 'sea', tone: 'urgent', alert: 'swims' },
  herons_stay: { icon: 'heron', tone: 'good', own: true },
  basket_spills: { icon: 'old_heron', tone: 'good', own: true },
  day_turns: { icon: 'rest', tone: 'good', own: true },
  gust: { icon: 'storm', tone: 'bad', own: true },
  weather_ends: { icon: 'repair', tone: 'bad', own: true },

  // Each land has a sign of its own, see `warningOf`.
  land_warns: null,
  // Written in the sky.
  leg_begins: null,
  red_rises: null,
  devoured: null,
  buried: null,
  foes_slain: null,
  clan_stays_behind: null,
  hushed_wake: null,
  hushed_lose_us: null,
  sleepwalker_wakes: null,
  hushed_mourned: null,
  ringer_seen: null,
  ringer_passed: null,
  ringer_wakes: null,
  ringer_answered: null,
  dry_rise: null,
  night_raises: null,
  light_sweeps: null,
  beast_sinks: null,
  raid_ends: null,
  ended: null,
  weather_begins: null,
  evening_circle: null,
  light_seen: null,
  light_reached: null,
  // Has a card or a line of its own, or stands among the warnings.
  wish_made: null,
  bristles: null,
  falling_behind: null,
  fork_ahead: null,
  demands_life: null,
  hooked: null,
  raid_coming: null,
  raid_begins: null,
  encounter_opens: null,
  encounter_begins: null,
  weather_sighted: null,
  // The answer to a click, there for everybody to see.
  pace_changed: null,
  fed: null,
  petted: null,
  horn: null,
  building_placed: null,
  rag_hung: null,
  road_lit: null,
  stomped: null,
  tossed: null,
  roared: null,
  arms_taken: null,
  // Seen in the world. What a shaking has done is told when it ends.
  shake_begins: null,
  delivered: null,
  beast_struck: null,
  pitch_poured: null,
};

/** The same worry stands among the warnings for as long as it lasts. */
const warningOf = (gauge: Gauge): Look => ({ icon: gauge, tone: 'bad', alert: WARNS[gauge] });

/** What an old decision brings is not always bad. */
const TURNS: Record<Aftermath, Tone> = {
  spy_strikes: 'urgent',
  deserters_turn: 'urgent',
  deserters_prove: 'good',
  captive_returns: 'urgent',
  fever_breaks_out: 'urgent',
  giants_answer: 'urgent',
  forge_hot: 'good',
  ida_comes: 'good',
  light_seen: 'good',
  chair_burnt: 'plain',
  calf_hurt: 'urgent',
  calf_dies: 'urgent',
  calf_falls_behind: 'urgent',
  calf_lost: 'urgent',
  calf_parts: 'good',
};

export interface Message extends Look {
  readonly key: number;
  readonly text: string;
  /** For one line in the middle of a fight. */
  readonly brief?: string;
  /** Of one kind. Empty if it only says why the last command was refused. */
  readonly events: readonly Event[];
}

const KEPT = 5;
/** Events of the same kind within this time become one message. */
const JOIN_MS = 5_000;
const STAY_MS: Record<Tone, number> = { plain: 9_000, good: 9_000, bad: 14_000, urgent: 18_000 };
const WEIGHT: Record<Tone, number> = { plain: 1, good: 1, bad: 2, urgent: 3 };
const weightOf = ({ trivial, tone }: Message) => (trivial ? 0 : WEIGHT[tone]);

/** What a shaking has done so far. */
interface Shaken {
  readonly lost: Of<'building_lost'>[];
  damaged: number;
  /** Seen from its beginning. */
  readonly whole: boolean;
}

/** So long somebody who has been asked may answer by doing it again. */
const MEANT_MS = 6_000;

/** The latest messages, the newest first. */
export class Messages {
  readonly list = new Observable<readonly Message[]>([]);
  readonly #session: GameSession;
  readonly #timers = new Map<number, () => void>();
  readonly #touched = new Map<number, number>();
  readonly #stop: readonly (() => void)[];
  #next = 0;
  /** It is told once it is over. */
  #shaken: Shaken | null = null;
  /** The stretch on which somebody has last been left standing for want of a bed. */
  #leftOn = -1;
  /** The last building that has burnt down. That has a message of its own. */
  #burnt = -1;
  /** Whether what the last command was refused for has come to an end. */
  #isOver: ((now: Hud) => boolean) | null = null;
  /** What the last question was about, and until when doing it again means yes. */
  #asked = { what: '', until: 0 };

  constructor(session: GameSession) {
    this.#session = session;
    // Loaded in the middle of it.
    if (session.hud.get().beast.motion === 'shaking') this.#shaken = { lost: [], damaged: 0, whole: false };
    this.#stop = [
      session.onEvents((events) => {
        // The sky comes before everybody else, so whatever is damaged up to a gust is told with it.
        const gust = events.findIndex(({ ev }) => ev === 'gust');
        events.filter(({ ev }, i) => i > gust || ev !== 'building_damaged').forEach(this.#take);
      }),
      session.hud.subscribe(() => {
        const hud = session.hud.get();
        // Nobody is told to build a tent beside the news that it stands.
        if (this.#isOver?.(hud)) this.forgetAnswer();
        if (hud.people.swims === null) this.#forget('swims');
        if (!hud.land?.edge) this.#forget('wood_calls');
      }),
    ];
  }

  refuse(reject: Reject): void {
    const hud = this.#session.hud.get();
    this.answer(t.rejects(reject, hud.people.next_bed));
    const isOver = endOf(reject, hud);
    if (!isOver?.(hud)) this.#isOver = isOver;
  }

  /** Says why the last command has done nothing, or what the player has asked for. Takes the place of the answer before. */
  answer(text: string, tone: Tone = 'bad'): void {
    this.forgetAnswer();
    this.#add({ key: this.#next++, icon: 'info', tone, events: [], text });
  }

  /** Whether something that cannot be taken back is meant: asks the first time, and is sure if it comes again soon. */
  means(what: string, question: string): boolean {
    const now = performance.now();
    const meant = this.#asked.what === what && now < this.#asked.until;
    this.#asked = { what: meant ? '' : what, until: now + MEANT_MS };
    if (!meant) this.answer(question);
    return meant;
  }

  /** It has been done after all. */
  forgetAnswer(): void {
    this.#isOver = null;
    this.list.update((list) => list.filter((message) => message.events.length > 0));
  }

  destroy(): void {
    for (const stop of this.#stop) stop();
    for (const cancel of this.#timers.values()) cancel();
  }

  #take = (event: Event): void => {
    const shaken = this.#shaken;
    switch (event.ev) {
      case 'shake_begins':
        this.#shaken = { lost: [], damaged: 0, whole: true };
        break;
      case 'building_damaged':
        if (shaken) return void shaken.damaged++;
        break;
      case 'building_lost':
        if (event.id === this.#burnt) return;
        if (event.thrown && event.kind === 'altar') this.#altarFell(event);
        if (event.thrown && shaken) return void shaken.lost.push(event);
        if (event.thrown && event.kind === 'altar') return;
        break;
      case 'burnt_down':
        this.#burnt = event.id;
        if (event.kind === 'altar') return this.#altarFell(event);
        break;
      case 'shake_ends':
        this.#shaken = null;
        return this.#add(this.#shakenOff(event, shaken ?? { lost: [], damaged: 0, whole: false }));
      case 'person_lost':
        // That is written in the sky.
        if (event.loss === 'devoured') return;
        break;
      case 'aftermath':
        if (event.what === 'giants_answer') return;
        break;
      case 'beast_decides':
        if (event.motion === 'dead') return;
        break;
      case 'fell_ill':
        // The message about the cart has all their names.
        if (event.source === 'cart') return;
        break;
      case 'land_left':
        if (!event.clean || !t.lands[event.biome].behind) return;
        break;
      case 'turned_away': {
        // Once on a stretch it is news. After that it is only a reproach.
        const { leg } = this.#session.hud.get().route;
        if (this.#leftOn === leg) return;
        this.#leftOn = leg;
        break;
      }
      case 'raid_ends':
        this.#forget('harpooned');
        break;
      case 'offering_made':
      case 'offering_broken':
        this.#forget('offering_begins');
        break;
      case 'hounds_gone':
        this.#forget('hounds_coming');
        break;
      case 'day_turns': {
        // The last night is no longer than our way through it, and nobody sleeps in it.
        const { leg, legs } = this.#session.hud.get().route;
        if (event.part !== 'morning' || leg + 1 >= legs) return;
        break;
      }
      case 'gust':
      case 'weather_ends':
        // What a storm has done is told after each gust, and in the end what is left of that.
        this.#forget('gust');
        if (event.hurt === 0 && !(event.ev === 'gust' && event.thrown > 0)) return;
        break;
    }
    const look = event.ev === 'land_warns' ? warningOf(event.gauge) : LOOKS[event.ev];
    if (!look || (look.trivial && inDanger(this.#session.hud.get()))) return;
    const now = performance.now();
    const open = this.list
      .get()
      .find(
        ({ key, own, events: [first] }) =>
          !own && first && joins(first, event) && now - this.#touched.get(key)! < JOIN_MS,
      );
    if (open) {
      const events = [...open.events, event];
      const joined = { ...open, events, text: this.#write(events) };
      this.list.update((list) => list.map((message) => (message === open ? joined : message)));
      this.#keep(joined);
    } else
      this.#add({
        key: this.#next++,
        ...look,
        icon: iconOf(event, look),
        tone: toneOf(event, look),
        events: [event],
        text: this.#write([event]),
        ...(event.ev === 'more_coming' && { brief: t.moreBriefly(event.foes) }),
      });
  };

  #write(events: readonly Event[]): string {
    const [first] = events;
    // The card with what came of it follows. This is what remains of it.
    if (first!.ev === 'encounter_ends' && !first!.by_itself) return t.book.deeds[first!.ending];
    // All events of one message are of the same kind, which the type of the table cannot express.
    const write = t.events[first!.ev] as (events: readonly Event[], beast: string) => string;
    return write(events, this.#session.beastName);
  }

  #forget(kind: Kind): void {
    const isOld = ({ events: [first] }: Message) => first?.ev === kind;
    if (this.list.get().some(isOld)) this.list.update((list) => list.filter((message) => !isOld(message)));
  }

  /** Three buttons are gone with it. That is not to be found out in the moment they are needed. */
  #altarFell(event: Event): void {
    // Before the third stage the beast takes nobody.
    const chooses = this.#session.hud.get().beast.stage >= 3;
    const text = chooses ? t.demand.withoutAltar.gone : t.deeds.gone;
    this.#add({ key: this.#next++, icon: 'altar', tone: 'urgent', own: true, events: [event], text });
  }

  #shakenOff(event: Of<'shake_ends'>, { lost, damaged, whole }: Shaken): Message {
    const tone = event.buildings + event.people > 0 ? 'urgent' : damaged > 0 ? 'bad' : 'good';
    // Whoever comes in the middle of it only knows what the end says itself.
    const seen = whole ? damaged : null;
    const text = t.shaken(whole ? lost : event.buildings, event.people, seen);
    const brief = t.shakenBriefly(whole ? lost.length : event.buildings, event.people, seen);
    return { key: this.#next++, icon: 'warning', tone, events: [event], text, brief };
  }

  #add(message: Message): void {
    if (message.tone === 'urgent') sounds.play('ui/notice');
    this.list.update((list) => {
      if (list.length < KEPT) return [message, ...list];
      const least = Math.min(...list.map(weightOf));
      const goes = list.findLast((old) => weightOf(old) === least)!;
      return [message, ...list.filter((old) => old !== goes)];
    });
    this.#keep(message);
  }

  /** Starts the time the message stays on screen anew. */
  #keep({ key, tone, events: [first] }: Message): void {
    this.#touched.set(key, performance.now());
    this.#timers.get(key)?.();
    const forget = () => {
      this.#timers.delete(key);
      this.#touched.delete(key);
      this.list.update((list) => list.filter((message) => message.key !== key));
    };
    const stays = (first && LOOKS[first.ev]?.stays) ?? STAY_MS[tone];
    this.#timers.set(key, afterRunning(this.#session, stays, forget));
  }
}

const iconOf = (event: Event, { icon }: Look): IconName =>
  event.ev === 'person_lost' && !FALLEN[event.loss] ? 'people' : icon;

function toneOf(event: Event, { tone }: Look): Tone {
  // One that has passed below us, or a deep that has let us pass.
  if (event.ev === 'wave' && event.hurt === 0 && event.names.length === 0) return 'plain';
  if (event.ev === 'deep_ends' && !event.dry) return 'bad';
  if (event.ev === 'aftermath') return TURNS[event.what];
  if (event.ev === 'day_turns') return event.sleepless > 0 ? 'bad' : 'good';
  if (event.ev === 'gust') return event.held ? 'plain' : 'bad';
  // What we take down ourselves is no loss.
  return event.ev === 'building_lost' && event.thrown ? 'bad' : tone;
}

/** Only losses of the same kind fit into one sentence. */
function joins(first: Event, next: Event): boolean {
  if (first.ev !== next.ev) return false;
  if (first.ev === 'person_lost' && next.ev === 'person_lost') return first.loss === next.loss;
  if (first.ev === 'building_lost' && next.ev === 'building_lost') return first.thrown === next.thrown;
  return true;
}

/** Tells later whether what a command was refused for is over by then, `null` if nobody can tell. */
function endOf(reject: Reject, { tick: then, stores }: Hud): ((now: Hud) => boolean) | null {
  switch (reject.why) {
    case 'no_beds':
      return ({ people }) => people.beds > people.count;
    case 'no_hands':
      return ({ people }) => people.idle > 0;
    case 'not_enough': {
      const needed = reject.missing.map((missing, i) => (missing > 0 ? stores.amounts[i]! + missing : 0));
      return (now) => needed.every((amount, i) => now.stores.amounts[i]! >= amount);
    }
    case 'not_yet':
      return ({ tick }) => tick >= then + reject.ticks;
    default:
      return null;
  }
}

/** Whether one of these warnings says the same, about the same person if it is about one. */
export function isWarnedOf({ alert, events }: Message, alerts: readonly Worry[]): boolean {
  const last = events.at(-1);
  if (last?.ev === 'beast_decides' && last.motion === 'exhausted') return alerts.some((a) => a.code === 'beast_tired');
  if (!alert || !last) return false;
  const about = last.ev === 'wounded' ? last.resident : null;
  return alerts.some((a) => a.code !== 'weather' && a.code === alert && (about === null || a.people.includes(about)));
}

/** In a fight the town burns behind these lines, and nobody has time for more. */
const IN_DANGER = 3;
/** Whoever forgets the Frost over a fight dies of it, and a chain holds until somebody does something about it. */
const NEVER_FORGOTTEN: ReadonlySet<Worry['code']> = new Set(['frost_near', 'chained']);

/** Why the last command has done nothing, or what the shaking has cost: whoever has ordered it waits for that. */
const isAnswer = ({ events: [first] }: Message) => !first || first.ev === 'shake_ends';

const goesOn = ({ stays }: Message) => stays !== undefined;

/** What there is to read: warnings, the worst first, and messages, the newest first. */
export interface Digest {
  readonly alerts: readonly Worry[];
  readonly messages: readonly Message[];
}

/**
 * In peace up to `most` warnings and every message that says something new, first
 * of all what is still going on. In
 * danger a few lines only, about the worst, and what has become of the last
 * command. `button`: below the warning of the Frost stands one more line.
 */
export function digestOf(
  alerts: readonly Worry[],
  messages: readonly Message[],
  { danger, most, button }: { danger: boolean; most: number; button: boolean },
): Digest {
  if (!danger) {
    const shown = alerts.slice(0, most);
    const news = messages.filter((message) => !isWarnedOf(message, shown));
    return { alerts: shown, messages: [...news.filter(goesOn), ...news.filter((message) => !goesOn(message))] };
  }
  const worst = alerts.filter(({ code, level }) => level > 2 || NEVER_FORGOTTEN.has(code));
  const news = messages.filter(
    (message) => (message.tone === 'urgent' || isAnswer(message)) && !isWarnedOf(message, worst),
  );
  const lines = button && worst.some(({ code }) => code === 'frost_near') ? IN_DANGER - 1 : IN_DANGER;
  const shown = worst.slice(0, news.length > 0 ? lines - 1 : lines);
  return { alerts: shown, messages: news.slice(0, lines - shown.length) };
}

/** What a message is about, if it can still be shown. */
export function subjectOf({ events }: Message): Selection | null {
  const event = events.at(-1);
  if (!event) return null;
  switch (event.ev) {
    case 'building_done':
    case 'bonded':
    case 'building_improved':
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
