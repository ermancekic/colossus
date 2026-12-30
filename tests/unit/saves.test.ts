import { readdirSync, readFileSync } from 'node:fs';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import 'fake-indexeddb/auto';
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest';
import type { Observable } from '../../web/src/game/observable';
import { createSession } from '../../web/src/game/session';
import type { Hud, Outcome } from '../../web/src/generated/types';
import { keepSaved } from '../../web/src/save/autosave';
import { createSaves } from '../../web/src/save/store';
import type { Result, Saves } from '../../web/src/save/types';
import type { GameSession } from '../../web/src/sim/contract';
import { loadSimulation } from '../support/simulation';

let saves: Saves;
let clock = 1_000;

/** Tabs that hear each other at once. */
class Channel {
  static open: Channel[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  constructor() {
    Channel.open.push(this);
  }
  postMessage(data: unknown): void {
    for (const other of Channel.open) if (other !== this) other.onmessage?.({ data });
  }
}

beforeAll(loadSimulation);
beforeEach(() => {
  vi.stubGlobal('indexedDB', new IDBFactory());
  Channel.open = [];
  vi.stubGlobal('BroadcastChannel', Channel);
  vi.spyOn(Date, 'now').mockImplementation(() => (clock += 1_000));
  saves = createSaves();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const journey = (beastName = 'Bramble') => createSession({ seed: 'saves', beast_name: beastName, known: [] });

function play(session: GameSession, seconds: number): void {
  for (let i = 0; i < seconds * 10; i++) session.advance(100);
}

function value<T>(result: Result<T>): T {
  if (!result.ok) throw new Error(result.error);
  return result.value;
}

/** What stands around the state in the text of a save. */
interface Save {
  version: number;
  tick: number;
}

const fileOf = (text: string, name = 'Before the pass.colossus.json') => new File([text], name);

test('a named save comes back as the same game', async () => {
  const session = journey();
  play(session, 30);
  const entry = value(await saves.save(session, 'Before the pass'));
  expect(entry).toMatchObject({ name: 'Before the pass', auto: false, beastName: 'Bramble', leg: 0, outcome: null });
  expect(entry.tick).toBeGreaterThan(290);
  expect(entry.people).toBe(session.hud.get().people.count);

  const loaded = value(await saves.load(entry.id));
  expect(loaded.hash()).toBe(session.hash());
  expect(loaded.beastName).toBe('Bramble');
});

test('the list is sorted by time and follows renaming, replacing and deleting', async () => {
  const session = journey();
  const first = value(await saves.save(session, 'one'));
  const second = value(await saves.save(session, 'two'));
  const names = async () => value(await saves.list()).map((entry) => entry.name);
  expect(await names()).toEqual(['two', 'one']);

  value(await saves.rename(second.id, 'three'));
  expect(await names()).toEqual(['three', 'one']);

  play(session, 5);
  value(await saves.save(session, 'one', first.id));
  expect(await names()).toEqual(['one', 'three']);
  expect(value(await saves.load(first.id)).hash()).toBe(session.hash());

  value(await saves.remove(first.id));
  expect(await names()).toEqual(['three']);
  expect(await saves.load(first.id)).toEqual({ ok: false, error: 'missing' });
  expect(await saves.rename(first.id, 'x')).toEqual({ ok: false, error: 'missing' });
});

test('every journey has one automatic save, the latest five are kept', async () => {
  const [a, b, c, d, e, g] = ['A', 'B', 'C', 'D', 'E', 'G'].map(journey) as GameSession[];
  for (const session of [a!, b!, a!, c!]) value(await saves.autosave(session));
  const beasts = async () => value(await saves.list()).map((entry) => entry.beastName);
  expect(await beasts()).toEqual(['C', 'A', 'B']);
  value(await saves.save(b!, 'stays'));
  for (const session of [d!, e!, g!]) value(await saves.autosave(session));
  expect(await beasts()).toEqual(['G', 'E', 'D', 'B', 'C', 'A']);
});

/** The end of a journey, as far as the saves are concerned. */
function lose(session: GameSession): GameSession {
  const hud = session.hud as Observable<Hud>;
  hud.set({ ...hud.get(), outcome: { kind: 'beast_died' } as Outcome });
  return session;
}

test('the journey that ended last stays, however many others are looked at', async () => {
  value(await saves.autosave(lose(journey('Lost before'))));
  const lost = journey('Lost');
  value(await saves.keepStretch(lost, 3));
  value(await saves.autosave(lose(lost)));
  for (const name of ['A', 'B', 'C', 'D', 'E', 'G']) value(await saves.autosave(journey(name)));
  expect(value(await saves.list()).map((entry) => entry.beastName)).toEqual(['G', 'E', 'D', 'C', 'B', 'Lost', 'Lost']);
  expect(value(await saves.trail(lost))).toHaveLength(1);
});

test('whoever takes up a trail finds it again after every further defeat', async () => {
  let session = journey();
  for (const leg of [3, 4]) {
    play(session, 2);
    value(await saves.keepStretch(session, leg));
  }
  for (let attempt = 0; attempt < 3; attempt++) {
    play(session, 5);
    value(await saves.autosave(lose(session)));
    const trail = value(await saves.trail(session));
    expect(trail.map(({ stretch }) => stretch)).toEqual([4, 3]);
    const again = value(await saves.load(trail[0]!.id));
    // The one that is over is saved once more when it makes room for the next.
    value(await saves.autosave(session));
    session = again;
  }
});

test('a lost journey without a start of a stretch leads back to the save it came from', async () => {
  const session = journey();
  play(session, 5);
  value(await saves.save(session, 'before the pass'));
  play(session, 20);
  value(await saves.autosave(session));
  const again = value(await saves.load(value(await saves.list()).find(({ name }) => name !== '')!.id));
  play(again, 1);
  value(await saves.autosave(lose(again)));
  expect(value(await saves.trail(again)).map(({ name }) => name)).toEqual(['before the pass']);
  expect(value(await saves.latest())?.name).toBe('before the pass');
});

test('a journey that has only just begun in another tab keeps its start', async () => {
  const other = createSaves();
  const young = journey('Young');
  value(await other.keepStretch(young, 0));
  const later = ['A', 'B', 'C', 'D', 'E', 'G'].map(journey);
  for (const session of later) value(await saves.autosave(session));
  expect(value(await other.trail(young))).toHaveLength(1);
  // By now it would have saved itself. So nobody plays it any more.
  clock += 120_000;
  value(await saves.autosave(later[0]!));
  expect(value(await other.trail(young))).toEqual([]);
});

test('whoever deletes a journey deletes the starts of its stretches as well, and no others', async () => {
  const [gone, stays] = [journey('Gone'), journey('Stays')];
  for (const session of [gone, stays]) {
    value(await saves.keepStretch(session, 1));
    value(await saves.autosave(session));
  }
  const entry = value(await saves.list()).find(({ beastName }) => beastName === 'Gone')!;
  value(await saves.remove(entry.id));
  expect(value(await saves.list()).map(({ beastName }) => beastName)).toEqual(['Stays', 'Stays']);
});

test('trials never push out a finished journey', async () => {
  const finished = journey('Arrived');
  play(finished, 190);
  value(await saves.keepStretch(finished, 6));
  play(finished, 10);
  const hud = finished.hud as Observable<Hud>;
  hud.set({ ...hud.get(), outcome: { kind: 'arrived' } as Outcome });
  value(await saves.autosave(finished));
  const [start] = value(await saves.trail(finished));
  // Some only have a look, and some are over at once.
  for (let trial = 0; trial < 12; trial++) {
    const session = value(await saves.load(start!.id));
    play(session, 5);
    value(await saves.autosave(trial % 2 ? lose(session) : session));
  }
  const list = value(await saves.list()).filter((entry) => entry.stretch === undefined);
  expect(list.filter(({ outcome }) => outcome === 'arrived')).toHaveLength(1);
  expect(list.length).toBeLessThanOrEqual(7);
});

test('after a defeat the way goes on at the start of the last stretch, not at an older save', async () => {
  const next = async () => {
    const entry = value(await saves.latest());
    return entry && [entry.beastName, entry.name, entry.stretch];
  };
  expect(await next()).toBeNull();
  const session = journey();
  value(await saves.save(session, 'early'));
  for (const leg of [3, 4]) value(await saves.keepStretch(session, leg));
  expect(await next()).toEqual(['Bramble', 'early', undefined]);
  value(await saves.autosave(lose(session)));
  expect(await next()).toEqual(['Bramble', '', 4]);

  // Taken up again it is a journey like any other.
  const again = value(await saves.load(value(await saves.latest())!.id));
  value(await saves.autosave(again));
  expect(await next()).toEqual(['Bramble', '', undefined]);
  // One without a trail leads nowhere, so the one before it counts.
  value(await saves.autosave(lose(journey('Lost'))));
  expect(await next()).toEqual(['Bramble', '', undefined]);
});

test('a loaded journey goes on in its own automatic save', async () => {
  const session = journey();
  const entry = value(await saves.autosave(session));
  const loaded = value(await saves.load(entry.id));
  play(loaded, 3);
  value(await saves.autosave(loaded));
  const list = value(await saves.list());
  expect(list.map(({ id }) => id)).toEqual([entry.id]);
  expect(list[0]!.tick).toBeGreaterThan(entry.tick);
});

const ticks = async () => value(await saves.list()).map(({ auto, tick }) => `${auto ? 'auto' : 'named'} ${tick}`);

test('loading an older save leaves what was reached where it is', async () => {
  const session = journey();
  play(session, 10);
  const older = value(await saves.save(session, 'older'));
  play(session, 20);
  const further = value(await saves.autosave(session));

  const loaded = value(await saves.load(older.id));
  play(loaded, 5);
  const own = value(await saves.autosave(loaded));
  expect(own.id).not.toBe(further.id);
  expect(await ticks()).toEqual([`auto ${own.tick}`, `auto ${further.tick}`, `named ${older.tick}`]);
  // From then on it has a place of its own.
  play(loaded, 5);
  expect(value(await saves.autosave(loaded)).id).toBe(own.id);
});

test('whoever loads the automatic save of the very journey being played gets what the list shows', async () => {
  const session = journey();
  play(session, 10);
  value(await saves.keepStretch(session, 0));
  play(session, 10);
  const [shown, hash] = [value(await saves.autosave(session)), session.hash()];
  play(session, 20);
  const reached = session.hud.get().tick;

  /** Goes back to it, plays on for a while and tells what is kept then. */
  const goBack = async (from: GameSession, seconds: number) => {
    const again = value(await saves.load(shown.id, from));
    expect(again.hash()).toBe(hash);
    // The session that is left is saved once more when it makes room for the next.
    value(await saves.autosave(from));
    play(again, seconds);
    value(await saves.autosave(again));
    return again;
  };
  const again = await goBack(session, 5);
  const itself = async () =>
    value(await saves.list())
      .filter(({ stretch }) => stretch === undefined)
      .map(({ tick }) => tick);
  const first = again.hud.get().tick;
  expect(await itself()).toEqual([first, reached, shown.tick]);
  expect(value(await saves.trail(session)).map(({ stretch }) => stretch)).toEqual([0]);

  // The second try goes wrong as well, and the third.
  const third = await goBack(again, 7);
  await goBack(third, 9);
  expect(await itself()).toContain(shown.tick);
  expect(await itself()).toContain(reached);
  // They all have the same start. In the list it stands once.
  expect(value(await saves.list()).filter(({ stretch }) => stretch !== undefined)).toHaveLength(1);
});

test('going back again and again never pushes out what it goes back to, nor grows without end', async () => {
  value(await saves.autosave(journey('Another')));
  let session = journey();
  play(session, 10);
  const shown = value(await saves.autosave(session));
  play(session, 1);
  for (let attempt = 0; attempt < 12; attempt++) {
    const before = value(await saves.list()).map(({ id }) => id);
    const again = value(await saves.load(shown.id, session));
    const after = value(await saves.list()).map(({ id }) => id);
    expect(
      before.filter((id) => !after.includes(id)),
      'a click on Load',
    ).toEqual([]);
    play(again, attempt + 2);
    value(await saves.autosave(again));
    session = again;
  }
  const list = value(await saves.list());
  expect(list.map(({ id }) => id)).toContain(shown.id);
  expect(list.length).toBeLessThanOrEqual(10);
});

test('loading the oldest of all journeys does not push it out', async () => {
  const oldest = value(await saves.autosave(journey('A')));
  for (const name of ['B', 'C', 'D', 'E']) value(await saves.autosave(journey(name)));
  const left = journey('G');
  play(left, 10);
  value(await saves.load(oldest.id, left));
  expect(value(await saves.list()).map(({ beastName }) => beastName)).toEqual(expect.arrayContaining(['A', 'G']));
});

test('loading what has just been saved adds nothing to the list', async () => {
  const session = journey();
  play(session, 10);
  const { id } = value(await saves.autosave(session));
  const again = value(await saves.load(id, session));
  expect(again.hash()).toBe(session.hash());
  value(await saves.load(id, again));
  expect(value(await saves.list())).toHaveLength(1);
});

test('two tabs with the same journey do not overwrite each other', async () => {
  const other = createSaves();
  const entry = value(await saves.autosave(journey()));
  const [here, there] = [value(await saves.load(entry.id)), value(await other.load(entry.id))];
  play(there, 30);
  const theirs = value(await other.autosave(there));
  expect(theirs.id).toBe(entry.id);

  play(here, 2);
  expect(await saves.autosave(here), 'said once').toEqual({ ok: false, error: 'apart' });
  play(here, 1);
  const ours = value(await saves.autosave(here));
  expect(await ticks()).toEqual([`auto ${ours.tick}`, `auto ${theirs.tick}`]);
  expect(value(await other.autosave(there)).id).toBe(entry.id);
  // Whoever reads the newest state goes on from there, in the same place.
  const again = value(await saves.load(theirs.id));
  expect(value(await saves.autosave(again)).id).toBe(theirs.id);
});

test('the starts of the last two stretches are kept, also for a journey that takes up the trail', async () => {
  const session = journey();
  for (const leg of [0, 1, 2]) {
    play(session, 3);
    expect(value(await saves.keepStretch(session, leg))).toMatchObject({ leg, stretch: leg });
  }
  const kept = async (of: GameSession) => value(await saves.trail(of)).map(({ stretch }) => stretch);
  expect(await kept(session)).toEqual([2, 1]);
  play(session, 10);
  value(await saves.autosave(session));

  // In the list they stand behind the journey itself, whatever is newer.
  value(await saves.save(journey('Other'), 'other'));
  expect(value(await saves.list()).map(({ stretch }) => stretch)).toEqual([undefined, undefined, 2, 1]);

  const again = value(await saves.load(value(await saves.trail(session))[1]!.id));
  expect(again.hud.get().tick).toBeGreaterThan(50);
  expect(await kept(again)).toEqual([1]);
  expect(await kept(session)).toEqual([2, 1]);
});

test('a journey can be disposed of right after the call', async () => {
  const session = journey();
  play(session, 2);
  const hash = session.hash();
  const saving = saves.autosave(session);
  session.dispose();
  expect(value(await saves.load(value(await saving).id)).hash()).toBe(hash);
});

test('an exported file can be imported again', async () => {
  const session = journey();
  play(session, 12);
  const entry = value(await saves.save(session, 'Pass: high/up'));
  const link = { click: vi.fn(), href: '', download: '' };
  let exported: Blob | undefined;
  vi.stubGlobal('document', { createElement: () => link });
  vi.spyOn(URL, 'createObjectURL').mockImplementation((blob) => ((exported = blob as Blob), 'blob:x'));
  value(await saves.exportFile(entry.id));
  expect(link.click).toHaveBeenCalledOnce();
  expect(link.download).toBe('Pass- high-up.colossus.json');

  const imported = value(await saves.importFile(fileOf(await exported!.text(), link.download)));
  expect(imported).toMatchObject({ name: 'Pass- high-up', tick: entry.tick, beastName: 'Bramble' });
  expect(value(await saves.load(imported.id)).hash()).toBe(session.hash());
});

test('files that are no saves are refused and leave nothing behind', async () => {
  const text = journey().save();
  const newer = JSON.stringify({ ...JSON.parse(text), version: 9_999 });
  for (const broken of ['', 'Hello', '{}', 'null', text.slice(0, -20)])
    expect(await saves.importFile(fileOf(broken)), broken).toEqual({ ok: false, error: 'unreadable' });
  expect(await saves.importFile(fileOf(newer))).toEqual({ ok: false, error: 'too_new' });
  expect(value(await saves.list())).toEqual([]);
});

const fixtures = new URL('../fixtures/', import.meta.url);
/** Real saves, each written by the game of its time. Players keep theirs, so a new format needs a step in `upgrade`. */
const old = readdirSync(new URL('old/', fixtures)).map((file) => `old/${file}`);
const current = readdirSync(fixtures).filter((file) => file.endsWith('.colossus.json'));

test.for([...old, ...current])('%s can be read, played on and saved again', async (path) => {
  const text = readFileSync(new URL(path, fixtures), 'utf8');
  const name = path.replace('old/', '').replace('.colossus.json', '');
  const imported = value(await saves.importFile(fileOf(text, `${name}.colossus.json`)));
  expect(imported).toMatchObject({ name, outcome: null, beastName: 'Shaggs', tick: (JSON.parse(text) as Save).tick });
  const session = value(await saves.load(imported.id));
  play(session, 120);
  const again = value(await saves.load(value(await saves.save(session, 'again')).id));
  expect(again.hash()).toBe(session.hash());
});

test('there is an old save of every version', () => {
  const versions = old.map((path) => (JSON.parse(readFileSync(new URL(path, fixtures), 'utf8')) as Save).version);
  const latest = (JSON.parse(journey().save()) as Save).version;
  expect(versions.toSorted((a, b) => a - b)).toEqual(Array.from({ length: latest }, (_, i) => i + 1));
});

test('a full or blocked storage is reported, and the next try starts over', async () => {
  const session = journey();
  const put = vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
    throw new DOMException('no room', 'QuotaExceededError');
  });
  expect(await saves.save(session, 'full')).toEqual({ ok: false, error: 'storage_full' });
  put.mockRestore();

  const blocked = createSaves();
  const open = vi.spyOn(indexedDB, 'open').mockImplementation(() => {
    throw new DOMException('denied', 'SecurityError');
  });
  expect(await blocked.list()).toEqual({ ok: false, error: 'storage_blocked' });
  expect(await blocked.autosave(session)).toEqual({ ok: false, error: 'storage_blocked' });
  open.mockRestore();
  expect(await blocked.list()).toEqual({ ok: true, value: [] });
});

test('a journey saves itself every minute of play, when hidden and at the end', async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] });
  const page = Object.assign(new EventTarget(), { visibilityState: 'visible' });
  vi.stubGlobal('document', page);
  vi.stubGlobal('addEventListener', () => {});
  vi.stubGlobal('removeEventListener', () => {});
  const autosave = vi.spyOn(saves, 'autosave');
  const keepStretch = vi.spyOn(saves, 'keepStretch');
  const session = journey();
  const onEvents = vi.spyOn(session, 'onEvents');
  const stop = keepSaved(saves, session);
  expect(keepStretch, 'the first stretch').toHaveBeenCalledTimes(1);
  onEvents.mock.calls[0]![0]([{ ev: 'leg_begins', leg: 1, biome: 'highland' }]);
  expect(keepStretch).toHaveBeenLastCalledWith(session, 1);

  vi.advanceTimersByTime(180_000);
  expect(autosave, 'nothing happened yet').not.toHaveBeenCalled();
  play(session, 1);
  vi.advanceTimersByTime(180_000);
  expect(autosave).toHaveBeenCalledTimes(1);

  play(session, 1);
  page.dispatchEvent(new Event('visibilitychange'));
  expect(autosave).toHaveBeenCalledTimes(1);
  page.visibilityState = 'hidden';
  page.dispatchEvent(new Event('visibilitychange'));
  expect(autosave).toHaveBeenCalledTimes(2);

  play(session, 1);
  expect(value((await stop())!).tick).toBe(session.hud.get().tick);
  play(session, 1);
  vi.advanceTimersByTime(180_000);
  page.dispatchEvent(new Event('visibilitychange'));
  expect(autosave).toHaveBeenCalledTimes(3);
  vi.useRealTimers();
});
