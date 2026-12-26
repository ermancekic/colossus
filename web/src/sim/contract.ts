/**
 * What the world view and the interface may expect from the running game.
 * `Session` in ../game/session.ts implements it on top of the wasm package.
 */
import type {
  Answer,
  BuildingInfo,
  BuildingKind,
  Catalog,
  Command,
  Event,
  Hud,
  Improvement,
  Named,
  Placement,
  ResidentInfo,
  SiteInfo,
} from '../generated/types';

/** 0 is paused. */
export type Speed = 0 | 1 | 2 | 3;

/**
 * Two consecutive ticks and how far real time has moved from one to the next.
 * Read slots with the constants from ../generated/layout. Both buffers are
 * copies owned by the session; they are swapped, never reallocated per tick.
 */
export interface FrameView {
  readonly previous: Int32Array;
  readonly current: Int32Array;
  /** 0 shows `previous`, 1 shows `current`. */
  readonly alpha: number;
  /** Counts up with every tick, also across loads. Unchanged means nothing moved. */
  readonly serial: number;
}

/** Minimal observable value; works with React's useSyncExternalStore. */
export interface Readable<T> {
  get(): T;
  subscribe(listener: () => void): () => void;
}

export interface GameSession {
  readonly catalog: Catalog;
  readonly beastName: string;

  /** Applies a command at once and refreshes the hud if it was accepted. */
  send(command: Command): Answer;

  readonly speed: Readable<Speed>;
  setSpeed(speed: Speed): void;

  /** Call once per animation frame with the real time since the last call. */
  advance(milliseconds: number): void;
  readonly frame: FrameView;

  /** Refreshed about five times a second and after every accepted command. */
  readonly hud: Readable<Hud>;

  /** Events of finished ticks, in order. Returns the unsubscribe function. */
  onEvents(listener: (events: readonly Event[]) => void): () => void;

  /** Details, fetched when asked for. `null` once the thing is gone. */
  building(id: number): BuildingInfo | null;
  resident(id: number): ResidentInfo | null;
  site(id: number): SiteInfo | null;
  /** Everybody who has travelled along so far, in the order they came. */
  book(): readonly Named[];
  /** Where `kind` could go. Pass the building's id when moving it. */
  placement(kind: BuildingKind, moving?: number): Placement;
  /** What it takes to improve a building, and what that does. `null` if there is nothing better. */
  improvement(id: number): Improvement | null;

  save(): string;
  /** State hash, for tests. */
  hash(): string;
  dispose(): void;
}
