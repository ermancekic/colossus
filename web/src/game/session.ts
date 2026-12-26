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
  NewGame,
  Placement,
  ResidentInfo,
  SiteInfo,
} from '../generated/types';
import init, { Game, type InitInput } from '../generated/colossus';
import wasmUrl from '../generated/colossus_bg.wasm?url';
import type { FrameView, GameSession, Speed } from '../sim/contract';
import { Observable } from './observable';

/** Real milliseconds per tick at speed 1. */
const TICK_MS = 100;
/** Never catch up more than this many ticks in one frame, e.g. after the tab was hidden. */
const MAX_TICKS_PER_FRAME = 8;
const HUD_INTERVAL_MS = 200;

let memory: WebAssembly.Memory | undefined;

/** Loads the simulation. Call once before creating a session. Tests pass the bytes themselves. */
export async function initSimulation(source: InitInput = wasmUrl): Promise<void> {
  memory ??= (await init({ module_or_path: source })).memory;
}

export const createSession = (options: NewGame): GameSession => new Session(new Game(JSON.stringify(options)));

/** Throws if the text is not a save this version can read. */
export const loadSession = (save: string): GameSession => new Session(Game.load(save));

/** The two latest frames. Buffers grow when needed and are reused otherwise. */
class Frames implements FrameView {
  previous = new Int32Array(1024);
  current = new Int32Array(1024);
  alpha = 1;
  serial = 0;

  /** After a tick. */
  take(game: Game): void {
    [this.previous, this.current] = [this.current, this.previous];
    this.refresh(game);
  }

  /** After a command, which takes effect at once, also while paused. */
  refresh(game: Game): void {
    const length = game.frame_len();
    if (this.current.length < length) this.current = new Int32Array(length * 2);
    this.current.set(new Int32Array(memory!.buffer, game.frame_ptr(), length));
    this.serial++;
  }
}

class Session implements GameSession {
  readonly catalog: Catalog = JSON.parse(Game.catalog()) as Catalog;
  readonly speed = new Observable<Speed>(1);
  readonly frame = new Frames();
  readonly hud: Observable<Hud>;
  readonly beastName: string;

  readonly #game: Game;
  readonly #listeners = new Set<(events: readonly Event[]) => void>();
  /** Game time that has passed but not been simulated yet. */
  #pending = 0;
  #hudAge = 0;
  /** Ticks have passed since the hud was read. */
  #hudStale = false;

  constructor(game: Game) {
    this.#game = game;
    // Twice, so that the first picture has a previous frame too.
    this.frame.take(game);
    this.frame.take(game);
    this.hud = new Observable(this.#readHud());
    this.beastName = this.hud.get().beast.name;
  }

  setSpeed(speed: Speed): void {
    this.speed.set(speed);
  }

  send(command: Command): Answer {
    const answer = JSON.parse(this.#game.command(JSON.stringify(command))) as Answer;
    if (answer.ok) {
      this.frame.refresh(this.#game);
      this.#publishEvents();
      this.#refreshHud();
    }
    return answer;
  }

  advance(milliseconds: number): void {
    this.#pending += milliseconds * this.speed.get();
    let ticks = Math.floor(this.#pending / TICK_MS);
    if (ticks > MAX_TICKS_PER_FRAME) {
      ticks = MAX_TICKS_PER_FRAME;
      this.#pending = ticks * TICK_MS;
    }
    for (let i = 0; i < ticks; i++) {
      this.#game.step(1);
      this.frame.take(this.#game);
      this.#publishEvents();
    }
    this.#pending -= ticks * TICK_MS;
    this.frame.alpha = this.#pending / TICK_MS;

    this.#hudAge += milliseconds;
    this.#hudStale ||= ticks > 0;
    // When the game is made to wait, nothing will change before long, so the hud catches up at once.
    if (this.#hudStale && (this.#hudAge >= HUD_INTERVAL_MS || milliseconds === 0)) this.#refreshHud();
  }

  onEvents(listener: (events: readonly Event[]) => void): () => void {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  }

  building = (id: number): BuildingInfo | null => JSON.parse(this.#game.building(id)) as BuildingInfo | null;
  resident = (id: number): ResidentInfo | null => JSON.parse(this.#game.resident(id)) as ResidentInfo | null;
  site = (id: number): SiteInfo | null => JSON.parse(this.#game.site(id)) as SiteInfo | null;
  book = (): readonly Named[] => JSON.parse(this.#game.book()) as Named[];
  placement = (kind: BuildingKind, moving?: number): Placement =>
    JSON.parse(this.#game.placement(JSON.stringify(kind), moving)) as Placement;
  improvement = (id: number): Improvement | null => JSON.parse(this.#game.improvement(id)) as Improvement | null;

  save = (): string => this.#game.save();
  hash = (): string => this.#game.hash();

  dispose(): void {
    this.#listeners.clear();
    this.#game.free();
  }

  #readHud = (): Hud => JSON.parse(this.#game.hud()) as Hud;

  #refreshHud(): void {
    this.#hudAge = 0;
    this.#hudStale = false;
    this.hud.set(this.#readHud());
  }

  #publishEvents(): void {
    const text = this.#game.take_events();
    if (!text) return;
    const events = JSON.parse(text) as Event[];
    for (const listener of [...this.#listeners]) listener(events);
  }
}
