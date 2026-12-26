import type { OutcomeKind } from '../generated/types';
import type { GameSession } from '../sim/contract';

/** Why something about saves failed. The interface has a text for each. */
export type SaveError =
  /** Not a save of this game, or damaged. */
  | 'unreadable'
  /** Written by a newer version of the game. */
  | 'too_new'
  /** No such save, e.g. deleted in another tab. */
  | 'missing'
  /** The browser has no room left. */
  | 'storage_full'
  /** The browser does not let the page store anything, e.g. in some private windows. */
  | 'storage_blocked'
  /** Nothing is lost: another tab plays the same journey, so from now on this one is kept apart from it. */
  | 'apart';

export type Result<T> = { ok: true; value: T } | { ok: false; error: SaveError };

/** What the list shows about a save, stored next to it so that nothing has to be parsed. */
export interface SaveEntry {
  id: string;
  /** Saves made by the game itself have an empty name. */
  auto: boolean;
  name: string;
  /** Milliseconds since 1970. */
  savedAt: number;
  beastName: string;
  tick: number;
  /** Counting from 0. */
  leg: number;
  people: number;
  /** Set if the journey is over. */
  outcome: OutcomeKind | null;
  /** Kept by the game when this stretch began, counting from 0. Missing for all other saves. */
  stretch?: number;
}

/** None of these throw or reject. */
export interface Saves {
  /** Newest first, automatic ones included. The starts of stretches follow the journey they belong to. */
  list(): Promise<Result<SaveEntry[]>>;
  /**
   * Where the player most likely wants to go on: the newest journey, or the
   * start of its last stretch if it was lost. `null` if nothing can go on.
   */
  latest(): Promise<Result<SaveEntry | null>>;
  /** Writes a named save. Pass the id of an existing one to replace it. */
  save(session: GameSession, name: string, id?: string): Promise<Result<SaveEntry>>;
  /**
   * Writes the automatic save of this journey. Every journey has its own, and
   * the latest few are kept, so a new journey never wipes out the last one. As
   * many that have been played to their end are kept apart from those.
   * The state is taken before the call returns: the session may be disposed of
   * right afterwards. Reports `apart` once if another tab had taken the place;
   * the save has been written all the same.
   */
  autosave(session: GameSession): Promise<Result<SaveEntry>>;
  /** Keeps the start of the stretch that has just begun, counting from 0, and the one before it. */
  keepStretch(session: GameSession, leg: number): Promise<Result<SaveEntry>>;
  /** The kept starts of the last stretches of this journey, the latest first, or else the save it was taken up from. */
  trail(session: GameSession): Promise<Result<SaveEntry[]>>;
  /**
   * Starts a session from a save, exactly as the list shows it. The caller owns
   * it and has to dispose of it. If the journey has already come further than
   * this save, the session gets an automatic save of its own, and what was
   * reached stays where it is. `leaving` is the journey that is being played
   * until then. It is saved first, and never in place of the save that is loaded.
   */
  load(id: string, leaving?: GameSession | null): Promise<Result<GameSession>>;
  /** For named saves; the game overwrites the names of its own. */
  rename(id: string, name: string): Promise<Result<SaveEntry>>;
  remove(id: string): Promise<Result<null>>;
  /** Hands the save to the browser as a download `<name>.colossus.json`. */
  exportFile(id: string): Promise<Result<null>>;
  /** Checks the file and adds it to the list as a named save. */
  importFile(file: File): Promise<Result<SaveEntry>>;
}
