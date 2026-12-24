import type { GameSession } from '../sim/contract';
import type { Result, SaveEntry, Saves } from './types';

const INTERVAL_MS = 60_000;

/**
 * Saves a journey by itself: once a minute while something happens, and when
 * the page is hidden or closed.
 *
 * Returns the function that ends this with a last save. Call it before another
 * session takes over; the old one may be disposed of right after the call.
 */
export function keepSaved(
  saves: Saves,
  session: GameSession,
  onResult: (result: Result<SaveEntry>) => void = () => {},
): () => Promise<Result<SaveEntry> | null> {
  // The session replaces its hud with every tick and every accepted command.
  let saved = session.hud.get();

  async function save(): Promise<Result<SaveEntry> | null> {
    const hud = session.hud.get();
    if (hud === saved) return null;
    saved = hud;
    const result = await saves.autosave(session);
    onResult(result);
    return result;
  }

  const onHidden = () => document.visibilityState === 'hidden' && void save();
  const timer = setInterval(() => void save(), INTERVAL_MS);
  document.addEventListener('visibilitychange', onHidden);
  addEventListener('pagehide', save);

  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onHidden);
    removeEventListener('pagehide', save);
    return save();
  };
}
