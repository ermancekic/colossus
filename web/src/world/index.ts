import type { GameSession } from '../sim/contract';
import type { ViewState } from '../game/view-state';

/** The PixiJS side of the game. Owns the canvas and the frame loop. */
export interface World {
  /**
   * Shows this session from now on and drives it: calls `session.advance`
   * once per animation frame. `null` shows nothing and stops the clock.
   */
  show(session: GameSession | null): void;
  /** Frames per second and frame times of the last seconds, for the measurement script. */
  readonly stats: { readonly frameTimes: Float32Array; readonly count: number };
  destroy(): void;
}

/** Loads all art, then resolves. Reports loading progress from 0 to 1. */
export async function createWorld(
  host: HTMLElement,
  view: ViewState,
  onProgress?: (part: number) => void,
): Promise<World> {
  void view;
  onProgress?.(1);
  let session: GameSession | null = null;
  let last = performance.now();
  const loop = (now: number) => {
    session?.advance(now - last);
    if (session) host.textContent = `beast at ${session.frame.current[4]! / 1000}`;
    last = now;
    handle = requestAnimationFrame(loop);
  };
  let handle = requestAnimationFrame(loop);
  return {
    show: (next) => (session = next),
    stats: { frameTimes: new Float32Array(0), count: 0 },
    destroy: () => cancelAnimationFrame(handle),
  };
}
