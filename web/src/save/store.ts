import { type DBSchema, type IDBPDatabase, openDB } from 'idb';
import { loadSession } from '../game/session';
import type { GameSession } from '../sim/contract';
import type { Result, SaveEntry, SaveError, Saves } from './types';

/**
 * Automatic saves of this many journeys are kept, and apart from them of as many
 * that have been played to their end, with their Book of Names.
 */
export const JOURNEYS_KEPT = 5;
/** Whoever takes up a trail and ends within so many ticks has only tried something, three minutes. */
const TRIAL_TICKS = 1_800;
/** Starts of stretches kept per journey. */
const STRETCHES_KEPT = 2;
/** A journey saves itself within the first minute, maybe in another tab. Until then its start is all there is of it. */
const FRESH_MS = 120_000;
const FILE_ENDING = '.colossus.json';

/** Ties a game to its automatic saves. */
interface Journey {
  journey: string;
  /** The tick at which it was taken up from another one. */
  since?: number;
  /** The save it was taken up from. */
  from?: string;
}

type StoredEntry = SaveEntry & Journey;

interface Schema extends DBSchema {
  /** What the list needs. */
  entries: { key: string; value: StoredEntry };
  /** The saves themselves under the same ids. */
  texts: { key: string; value: string };
}

class Failure extends Error {
  readonly code: SaveError;
  constructor(code: SaveError) {
    super(code);
    this.code = code;
  }
}

/** Runs `work` and turns whatever goes wrong into a code. */
async function attempt<T>(work: () => Promise<T>): Promise<Result<T>> {
  try {
    return { ok: true, value: await work() };
  } catch (error) {
    if (error instanceof Failure) return { ok: false, error: error.code };
    const full = error instanceof DOMException && error.name === 'QuotaExceededError';
    return { ok: false, error: full ? 'storage_full' : 'storage_blocked' };
  }
}

/** Starts a session from the text of a save. */
function open(text: string): GameSession {
  try {
    return loadSession(text);
  } catch (error) {
    throw new Failure(String(error).includes('too_new') ? 'too_new' : 'unreadable');
  }
}

const newestFirst = (a: SaveEntry, b: SaveEntry) => b.savedAt - a.savedAt || b.tick - a.tick;

const isStretch = (entry: SaveEntry) => entry.stretch !== undefined;

/**
 * Puts the starts of the stretches behind the journey itself. One that has only
 * just begun has nothing else yet. Journeys that share a start show it once.
 */
function inOrder(entries: readonly StoredEntry[]): StoredEntry[] {
  const shown = new Set<string>();
  const isNew = ({ savedAt, tick }: StoredEntry) => {
    const start = `${savedAt} ${tick}`;
    return !shown.has(start) && shown.add(start);
  };
  const itself = (entry: StoredEntry) => entry.auto && !isStretch(entry);
  const saved = new Set(entries.filter(itself).map((entry) => entry.journey));
  return entries.flatMap((entry) => {
    if (isStretch(entry)) return saved.has(entry.journey) ? [] : [entry];
    if (!itself(entry)) return [entry];
    const starts = entries.filter((start) => isStretch(start) && start.journey === entry.journey);
    return [entry, ...starts.filter(isNew)];
  });
}

const lost = ({ outcome }: SaveEntry) => outcome === 'beast_died' || outcome === 'abandoned';

/** Played to its end, and not only for a try. */
const isFinished = ({ outcome, tick, since = 0 }: StoredEntry) => outcome !== null && tick - since >= TRIAL_TICKS;

/** Where a journey can be taken up again, the latest first: at the start of a stretch, or else where it was taken up last. */
function trailOf(entries: readonly StoredEntry[], { journey, from }: Journey): StoredEntry[] {
  const starts = entries.filter((entry) => isStretch(entry) && entry.journey === journey);
  return starts.length > 0 ? starts : entries.filter((entry) => entry.id === from && entry.outcome === null);
}

export function createSaves(): Saves {
  let connection: Promise<IDBPDatabase<Schema>> | undefined;
  const journeys = new WeakMap<GameSession, Journey>();
  /** Those that go on in this tab and have no save of their own yet, only the starts of their stretches. */
  const starting = new Set<string>();
  /** Journeys that another tab has saved since this one has last read them. */
  const taken = new Set<string>();
  const tabs = new BroadcastChannel('colossus-saves');
  tabs.onmessage = ({ data }: MessageEvent<string>) => taken.add(data);

  function database(): Promise<IDBPDatabase<Schema>> {
    const forget = () => (connection = undefined);
    connection ??= openDB<Schema>('colossus', 1, {
      upgrade(db) {
        db.createObjectStore('entries', { keyPath: 'id' });
        db.createObjectStore('texts');
      },
      terminated: forget,
    });
    // Whoever waits for it hears about the failure; the next call tries again.
    connection.catch(forget);
    return connection;
  }

  function begin(session: GameSession, journey: Journey): Journey {
    journeys.set(session, journey);
    starting.add(journey.journey);
    return journey;
  }

  const journeyOf = (session: GameSession): Journey =>
    journeys.get(session) ?? begin(session, { journey: crypto.randomUUID() });

  function describe(session: GameSession, own: Pick<SaveEntry, 'id' | 'auto' | 'name'>): StoredEntry {
    const hud = session.hud.get();
    return {
      ...own,
      savedAt: Date.now(),
      beastName: session.beastName,
      // Time goes on in the valley, but the journey was over when it was over.
      tick: hud.outcome?.ticks ?? hud.tick,
      leg: hud.route.leg,
      people: hud.people.count,
      outcome: hud.outcome?.kind ?? null,
      ...journeyOf(session),
    };
  }

  async function write(entry: StoredEntry, text: string): Promise<SaveEntry> {
    const tx = (await database()).transaction(['entries', 'texts'], 'readwrite');
    const done = Promise.all([
      tx.objectStore('entries').put(entry),
      tx.objectStore('texts').put(text, entry.id),
      tx.done,
    ]);
    // Without waiting for the answers, so that it still goes through while the page closes.
    tx.commit();
    await done;
    return entry;
  }

  async function entryOf(id: string): Promise<StoredEntry> {
    const entry = await (await database()).get('entries', id);
    if (!entry) throw new Failure('missing');
    return entry;
  }

  async function textOf(id: string): Promise<string> {
    const text = await (await database()).get('texts', id);
    if (text === undefined) throw new Failure('missing');
    return text;
  }

  async function erase(ids: readonly string[]): Promise<void> {
    const tx = (await database()).transaction(['entries', 'texts'], 'readwrite');
    await Promise.all([
      ...ids.flatMap((id) => [tx.objectStore('entries').delete(id), tx.objectStore('texts').delete(id)]),
      tx.done,
    ]);
  }

  const all = async () => (await (await database()).getAll('entries')).sort(newestFirst);

  const autoId = (journey: string) => `auto-${journey}`;
  const stretchId = (journey: string, leg: number) => `stretch-${journey}-${leg}`;

  /**
   * Writes the automatic save of a session, reading its state before the first
   * wait. `apart`: its place has to stay as it is, for the reason given there.
   */
  async function keep(session: GameSession, apart: Partial<Journey> | null): Promise<SaveEntry> {
    const before = journeyOf(session);
    const own = apart ? begin(session, { ...before, ...apart, journey: crypto.randomUUID() }) : before;
    const entry = describe(session, { id: autoId(own.journey), auto: true, name: '' });
    await write(entry, session.save());
    starting.delete(own.journey);
    tabs.postMessage(own.journey);
    if (apart) await copyStarts({ ...entry, journey: before.journey }, own);
    await tidy();
    return entry;
  }

  /** Makes room: older stretches of the same journey, and whole journeys, those that were lost first. */
  async function tidy(): Promise<void> {
    const own = (await all()).filter((entry) => entry.auto);
    const itself = own
      .filter((entry) => !isStretch(entry))
      .sort((a, b) => Number(lost(a)) - Number(lost(b)) || newestFirst(a, b));
    // However often somebody only tries something, the finished journeys stay.
    const { finished = [], open = [] } = Object.groupBy(itself, (entry) => (isFinished(entry) ? 'finished' : 'open'));
    /** Where somebody went back to and on from there. It is not counted, and stays for as long as what came of it. */
    const isSource = ({ id }: StoredEntry) => own.some((entry) => entry.from === id);
    const kept = new Set(
      [...finished.slice(0, JOURNEYS_KEPT), ...open.filter((entry) => !isSource(entry)).slice(0, JOURNEYS_KEPT)].map(
        (entry) => entry.journey,
      ),
    );
    for (const journey of starting) kept.add(journey);
    // What has just been written.
    kept.add(own[0]!.journey);
    for (const entry of own) if (isStretch(entry) && Date.now() - entry.savedAt < FRESH_MS) kept.add(entry.journey);
    // Whoever has just lost one wants to take up its trail, whatever is looked at before.
    const ended = own.find((entry) => entry.outcome !== null);
    if (ended) kept.add(ended.journey);
    const sources = new Set(own.filter((entry) => kept.has(entry.journey)).map((entry) => entry.from));
    for (const { id, journey } of itself) if (sources.has(id)) kept.add(journey);
    const starts = new Map<string, number>();
    const outdated = own.filter((entry) => {
      if (!kept.has(entry.journey)) return true;
      if (!isStretch(entry)) return false;
      const before = starts.get(entry.journey) ?? 0;
      starts.set(entry.journey, before + 1);
      return before >= STRETCHES_KEPT;
    });
    if (outdated.length > 0) await erase(outdated.map((entry) => entry.id));
  }

  /** The way up to here belongs to both once a journey has split in two. */
  async function copyStarts(from: Pick<StoredEntry, 'journey' | 'tick'>, to: Journey): Promise<void> {
    for (const start of await all()) {
      if (start.journey !== from.journey || !isStretch(start) || start.tick > from.tick) continue;
      await write({ ...start, ...to, id: stretchId(to.journey, start.stretch!) }, await textOf(start.id));
    }
  }

  return {
    list: () => attempt(async () => inOrder(await all())),

    latest: () =>
      attempt(async () => {
        const entries = await all();
        for (const entry of entries) {
          if (isStretch(entry)) continue;
          if (!lost(entry)) return entry;
          const [start] = entry.auto ? trailOf(entries, entry) : [];
          if (start) return start;
        }
        return null;
      }),

    save: (session, name, id = crypto.randomUUID()) =>
      attempt(() => write(describe(session, { id, auto: false, name }), session.save())),

    autosave: (session) => {
      const apart = taken.has(journeyOf(session).journey);
      return attempt(async () => {
        const entry = await keep(session, apart ? {} : null);
        if (apart) throw new Failure('apart');
        return entry;
      });
    },

    keepStretch: (session, leg) =>
      attempt(async () => {
        const { journey } = journeyOf(session);
        const about = describe(session, { id: stretchId(journey, leg), auto: true, name: '' });
        // The summary may still be the one from before the signpost.
        const entry = await write({ ...about, leg, stretch: leg }, session.save());
        await tidy();
        return entry;
      }),

    trail: (session) => attempt(async () => trailOf(await all(), journeyOf(session))),

    load: (id, leaving) =>
      attempt(async () => {
        const [entry, text] = await Promise.all([entryOf(id), textOf(id)]);
        if (leaving && leaving.save() !== text) {
          // It goes on in this tab, so it is not the one that makes room, however old it is.
          starting.add(entry.journey);
          const { journey } = journeyOf(leaving);
          // What is being loaded stays in the list, also if it is where this very journey has been saved until now.
          const apart = id === autoId(journey) ? { from: id } : taken.has(journey) ? {} : null;
          await keep(leaving, apart);
        }
        const further = (await all()).some((other) =>
          other.id === autoId(entry.journey) ? other.tick > entry.tick : other.from === id,
        );
        const session = open(text);
        const { journey, since } = entry;
        if (further) {
          const own = begin(session, { journey: crypto.randomUUID(), since: entry.tick, from: entry.id });
          await copyStarts(entry, own);
        } else {
          begin(session, { journey, since, from: entry.auto ? entry.from : entry.id });
          taken.delete(journey);
        }
        return session;
      }),

    rename: (id, name) =>
      attempt(async () => {
        const entry = { ...(await entryOf(id)), name };
        await (await database()).put('entries', entry);
        return entry;
      }),

    remove: (id) =>
      attempt(async () => {
        // The starts of its stretches go with a journey.
        const starts = (await all()).filter((entry) => isStretch(entry) && autoId(entry.journey) === id);
        await erase([id, ...starts.map((entry) => entry.id)]);
        return null;
      }),

    exportFile: (id) =>
      attempt(async () => {
        const [entry, text] = await Promise.all([entryOf(id), textOf(id)]);
        download(fileName(entry), text);
        return null;
      }),

    importFile: (file) =>
      attempt(async () => {
        const session = open(await file.text());
        try {
          const name = file.name.replace(FILE_ENDING, '').replace(/\.json$/, '');
          // Written anew, so that saves of older versions are up to date from now on.
          return await write(describe(session, { id: crypto.randomUUID(), auto: false, name }), session.save());
        } finally {
          session.dispose();
        }
      }),
  };
}

/** Without characters that file systems refuse. */
function fileName(entry: SaveEntry): string {
  const name = entry.name || `${entry.beastName} ${new Date(entry.savedAt).toISOString().slice(0, 10)}`;
  return name.replace(/[\\/:*?"<>|\p{Cc}]/gu, '-') + FILE_ENDING;
}

function download(name: string, text: string): void {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}
