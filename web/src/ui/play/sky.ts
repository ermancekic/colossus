import { afterRunning } from '../../game/countdown';
import { Observable } from '../../game/observable';
import type { Aftermath, Event, Loss } from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession, Readable } from '../../sim/contract';

export interface Words {
  /** Different words begin anew. */
  readonly key: number;
  /** Large. Without it the line stands for itself, small. */
  readonly title?: string;
  /** What it means, below. */
  readonly line?: string;
  /** The line counts as much as the title. */
  readonly heavy?: boolean;
  /** Goes on with the line where there is room for it. */
  readonly more?: string;
  /** All is well again, and we are all there. The next of them take that back. */
  readonly clear?: boolean;
  /** Something terrible. */
  readonly dark?: boolean;
}

/** So long the words stay. */
export const lastsOf = ({ title, line = '', more = '' }: Omit<Words, 'key'>): number =>
  title ? SHOWN_MS : Math.max(SMALL_MS, (line.length + more.length) * LETTER_MS);

/**
 * How much room there is for words in the sky: none, because a card needs all
 * the attention; some, in the middle of a fight; enough in peace, though a card
 * has to fold for them; or nothing else is there at all.
 */
export const ROOM = { none: 0, fight: 1, peace: 2, free: 3 } as const;
export type Room = (typeof ROOM)[keyof typeof ROOM];

const SHOWN_MS = 5_500;
/** For a small line. A story is longer than most, and needs so much for each letter. */
const SMALL_MS = 4_500;
const LETTER_MS = 60;
/** So long nobody says anything after the picture has told something terrible. */
const SILENCE_MS = 2_000;
/** What has waited longer than this is no news any more, unless it matters. */
const STALE_MS = 9_000;

/** Whether somebody who is gone in this way is counted with the dead of an attack, or has only left us. */
export const FALLEN: Record<Loss, boolean> = {
  shaken: true,
  left_behind: true,
  starved: true,
  frozen: true,
  fell: true,
  offered: true,
  devoured: true,
  torn: true,
  slain: true,
  shot: true,
  crushed: true,
  burnt: true,
  pecked: true,
  swallowed: true,
  fever: true,
  drowned: true,
  // Nobody knows what becomes of them, and some come back.
  taken: false,
  gave_up: false,
  stayed: false,
  given: false,
  turned: false,
  went_alone: false,
  nursed: false,
  came_in_spring: false,
};

const CALF_GONE: ReadonlySet<Aftermath> = new Set(['calf_dies', 'calf_lost']);

interface Waiting {
  readonly words: Words;
  readonly needs: Room;
  readonly until: number;
}

/**
 * What deserves the whole sky for a few seconds: a new landscape, a redder
 * beast, death and triumph. One after the other, nothing takes the place of
 * something else.
 */
export class Sky {
  readonly words = new Observable<Words | null>(null);
  /** The picture speaks for itself, and for a while after that nobody dares to. No card either. */
  readonly silence = new Observable(false);
  readonly #session: GameSession;
  #queue: readonly Waiting[] = [];
  readonly #stop: readonly (() => void)[];
  #cancel: (() => void) | null = null;
  #breath: (() => void) | null = null;
  #later: (() => void) | null = null;
  #room: Room = ROOM.none;
  #next = 0;
  /** Those of us who have fallen in the attack that is going on, whatever by. */
  #fallen: string[] = [];
  /** Somebody has left us alive since then. */
  #left = false;
  /** What the last attack has cost them, and us in goods. */
  #sum = { slain: 0, stolen: 0 };
  /** We have seen it begin. */
  #begun = false;
  /** The Wyrm was in it, and it is dead. */
  #wyrmOver = false;
  /** They have lost us, and nobody had to win. */
  #lostUs = false;
  /** So many of them the sun has turned to dust. */
  #dust = 0;
  /** The first light of the morning has got them all, and that has been told. */
  #swept = false;
  /** Who has died since the night fell, and whether nobody has left us either. `null`: we have not seen it fall. */
  #night: { dead: string[]; whole: boolean } | null = null;
  /** It is dark, and nobody has said yet how many we are. */
  #uncounted = false;

  /** `hushed`: the picture is telling something on its own. */
  constructor(session: GameSession, hushed: Readable<boolean>) {
    this.#session = session;
    this.#stop = [
      session.onEvents((events) => events.forEach(this.#take)),
      hushed.subscribe(() => {
        this.#breath?.();
        if (hushed.get()) this.silence.set(true);
        else this.#breath = afterRunning(session, SILENCE_MS, this.#break);
      }),
    ];
  }

  destroy(): void {
    for (const stop of this.#stop) stop();
    this.#cancel?.();
    this.#breath?.();
    this.#later?.();
  }

  #break = (): void => {
    this.silence.set(false);
    this.#go();
  };

  /** What is already being said may finish. */
  set room(room: Room) {
    if (room === this.#room) return;
    this.#room = room;
    const { sky, people } = this.#session.hud.get();
    if (sky.part === 'night') this.#countLamps(people.count);
    this.#go();
  }

  /** Once a night, and not in the middle of a fight. After it there may be fewer. */
  #countLamps(lamps: number): void {
    if (!this.#uncounted || this.#room < ROOM.peace) return;
    this.#uncounted = false;
    this.say({ line: t.hours.nightfall(lamps) }, ROOM.peace, false);
  }

  /** `needs`: where it may be said. `lasting`: worth telling however long it has to wait. */
  say(words: Omit<Words, 'key'>, needs: Room = ROOM.fight, lasting = true): void {
    const until = lasting ? Infinity : performance.now() + STALE_MS;
    this.#queue = [...this.#queue, { words: { ...words, key: this.#next++ }, needs, until }];
    this.#go();
  }

  #go(): void {
    if (this.words.get() || this.silence.get()) return;
    const now = performance.now();
    this.#queue = this.#queue.filter(({ until }) => until >= now);
    const allowed = ({ needs }: Waiting) => needs <= this.#room;
    // The big ones first. Quiet lines are for the time between them.
    const big = this.#queue.findIndex((waiting) => waiting.words.title !== undefined && allowed(waiting));
    const at = big >= 0 ? big : this.#queue.findIndex(allowed);
    if (at < 0) return;
    const { words } = this.#queue[at]!;
    this.#queue = this.#queue.toSpliced(at, 1);
    this.words.set(words);
    this.#cancel = afterRunning(this.#session, lastsOf(words), () => {
      this.words.set(null);
      this.#go();
    });
  }

  /** The dead of this stretch, as the book knows them. */
  #deadHere() {
    const { leg } = this.#session.hud.get().route;
    return this.#session.book().filter(({ fate, leg: at }) => fate !== null && FALLEN[fate] && at === leg);
  }

  /** Nobody has died since it began, in the fight or beside it. */
  #whole = (): boolean => {
    const { people, alerts } = this.#session.hud.get();
    const away = people.taken.length > 0 || alerts.some(({ code }) => code === 'swims');
    return !away && !this.#left && this.#fallen.length === 0 && (this.#begun || this.#deadHere().length === 0);
  };

  /** It is not over after all, or not for long. */
  #takeBack(): void {
    this.#queue = this.#queue.filter(({ words }) => !words.clear);
    if (!this.words.get()?.clear) return;
    this.#cancel?.();
    this.words.set(null);
  }

  /** Whoever loads a journey in the middle of a fight has not heard all the names. The book may still know them. */
  #namesOf(killed: number): readonly string[] | number {
    if (this.#fallen.length === killed) return this.#fallen;
    const dead = this.#deadHere();
    // If as many have died on the whole stretch, it was all of them. Otherwise nobody is named by mistake.
    return dead.length === killed ? dead.map(({ name }) => name) : killed;
  }

  #take = (event: Event): void => {
    const beast = this.#session.beastName;
    switch (event.ev) {
      case 'red_rises':
        return this.say(
          { title: t.red.stages[event.stage]!, line: t.events.red_rises([event], beast), dark: true },
          ROOM.peace,
        );
      case 'devoured':
        // The world hears of it in the same moment, and shows it before anybody says a word.
        return queueMicrotask(() =>
          this.say({ title: event.name, line: t.events.devoured([event], beast), dark: true }),
        );
      case 'aftermath':
        if (event.what === 'giants_answer') this.say(t.sky.giants);
        // It dies as one of us.
        if (CALF_GONE.has(event.what)) this.say({ line: t.events.aftermath([event], beast), dark: true });
        return;
      case 'buried': {
        const { mourners } = event;
        const more = mourners.length > 0 ? t.sky.mourners(mourners) : undefined;
        return this.say({ line: t.events.buried([event], beast), more }, ROOM.fight, false);
      }
      case 'foes_slain':
        if (event.kind === 'wyrm') {
          this.#wyrmOver = true;
          this.say(t.sky.wyrm);
        }
        if (event.kind === 'ringer') this.say({ line: t.events.foes_slain([event], beast), dark: true });
        return;
      case 'wyrm_leaves':
        this.#wyrmOver = true;
        return this.say(t.sky.wyrmLeaves);
      case 'clan_stays_behind':
        // First the land has its name.
        this.#later = afterRunning(this.#session, SILENCE_MS, () =>
          this.say({ line: t.events.clan_stays_behind([event], beast), more: t.sky.omen }, ROOM.peace, false),
        );
        return;
      case 'hushed_wake':
        this.#takeBack();
        return this.say(
          { line: t.sky.doors, more: t.events.hushed_wake([event], beast), dark: true },
          ROOM.fight,
          false,
        );
      case 'hushed_lose_us':
        this.#lostUs = true;
        return this.say({ line: t.events.hushed_lose_us([event], beast) }, ROOM.fight, false);
      case 'ringer_seen':
        return this.say({ line: t.events.ringer_seen([event], beast) }, ROOM.peace, false);
      case 'ringer_passed':
        return this.say({ line: t.events.ringer_passed([event], beast), more: t.sky.relief }, ROOM.fight, false);
      case 'sleepwalker_wakes':
        return this.say(
          { line: t.events.sleepwalker_wakes([event], beast), more: t.sky.seeks, dark: true },
          ROOM.fight,
          false,
        );
      case 'hushed_mourned':
        return this.say({ line: t.events.hushed_mourned([event], beast), more: t.sky.nightgown, dark: true });
      case 'ringer_wakes':
        return this.say(
          { line: t.events.ringer_wakes([event], beast), more: t.sky.bell, dark: true },
          ROOM.fight,
          false,
        );
      case 'ringer_answered':
        return this.say({ line: t.events.ringer_answered([event], beast), more: t.sky.watch }, ROOM.fight, false);
      case 'dry_rise':
        return this.say({ line: t.events.dry_rise([event], beast), dark: true }, ROOM.fight, false);
      case 'night_raises': {
        const more = event.ticks > 0 ? t.gauges.heat.light(t.format.span(event.ticks)) : undefined;
        return this.say({ line: t.events.night_raises([event], beast), more, dark: true }, ROOM.fight, false);
      }
      case 'light_sweeps':
        this.#swept = true;
        return this.say({ title: t.sky.dawn, line: t.events.light_sweeps([event], beast) });
      case 'dry_crumbles':
        this.#dust++;
        return;
      case 'beast_sinks':
        return this.say({ line: t.events.beast_sinks([event], beast), dark: true }, ROOM.fight, false);
      case 'raid_begins':
        this.#takeBack();
        this.#begun = true;
        this.#fallen = [];
        this.#left = false;
        this.#wyrmOver = false;
        this.#lostUs = false;
        this.#dust = 0;
        this.#swept = false;
        return;
      case 'person_lost': {
        if (this.#night) this.#night.whole = false;
        if (!FALLEN[event.loss]) {
          this.#left = true;
          return;
        }
        this.#fallen.push(event.name);
        this.#night?.dead.push(event.name);
        // An arrow was still in the air when the last of them ran.
        const over = [this.words.get(), ...this.#queue.map(({ words }) => words)].find((words) => words?.clear);
        if (over && event.loss !== 'devoured') {
          this.#takeBack();
          return this.say({ title: over.title, line: t.sky.toll(this.#sum, [event.name], false) });
        }
        const more = this.#session.hud.get().sky.part === 'night' ? t.hours.lampOut : undefined;
        // Whom the beast takes is told in big words.
        if (event.loss !== 'devoured')
          this.say({ line: t.events.person_lost([event], beast), more, dark: true }, ROOM.fight, false);
        return;
      }
      case 'day_turns': {
        if (event.part === 'night') {
          this.#night = { dead: [], whole: true };
          this.#swept = false;
          this.#uncounted = true;
          this.#countLamps(event.lamps);
        } else if (event.part === 'morning') {
          this.#uncounted = false;
          if (!this.#swept || this.#night?.dead.length)
            this.say({ line: t.hours.daybreak(this.#night) }, ROOM.peace, false);
          this.#night = null;
        }
        return;
      }
      case 'weather_begins': {
        // Where somebody listens for us the rain is worth more than elsewhere.
        const hides = event.kind === 'rain' && this.#session.hud.get().land?.gauge === 'stir';
        const more = hides ? t.skies.rain.advice({ here: true, heard: true }) : undefined;
        return this.say({ line: t.events.weather_begins([event], beast), more }, ROOM.peace, false);
      }
      case 'weather_ends':
        return this.say({ line: t.skies[event.kind].ends }, ROOM.peace, false);
      case 'evening_circle':
        return this.say({ line: t.events.evening_circle([event], beast) }, ROOM.peace);
      case 'light_seen':
        return this.say({ line: t.events.light_seen([event], beast) }, ROOM.peace, false);
      case 'light_reached':
        // Whoever has wondered what it was hears it, however long a card is open.
        return this.say({ line: t.events.light_reached([event], beast) }, ROOM.peace);
      case 'raid_ends': {
        // The sum has all the names of ours who have not been told yet.
        this.#queue = this.#queue.filter(({ words, until }) => words.title || !words.dark || until === Infinity);
        const lost = this.#namesOf(event.killed);
        // Nothing is bigger than the end of the Wyrm, or that it leaves. Only our dead are still to be named.
        if (this.#wyrmOver)
          return event.killed > 0 ? this.say({ line: t.sky.toll({ slain: 0, stolen: 0 }, lost, false) }) : undefined;
        if (this.#swept)
          return event.killed > 0 ? this.say({ line: t.sky.toll({ slain: 0, stolen: 0 }, lost, false) }) : undefined;
        this.#sum = { slain: event.slain - this.#dust, stolen: event.stolen };
        const toll = t.sky.toll(this.#sum, lost, this.#whole());
        return this.say({
          title: this.#lostUs ? t.sky.asleep : t.sky.raidOver,
          line: [this.#dust > 0 && t.sky.sand, toll].filter(Boolean).join(' ') || undefined,
          clear: event.killed === 0,
        });
      }
    }
  };
}
