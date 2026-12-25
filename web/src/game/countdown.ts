import type { GameSession } from '../sim/contract';

/** Calls back once the game has been running for this long: a pause stops the clock. Returns what cancels it. */
export function afterRunning(
  { speed }: Pick<GameSession, 'speed'>,
  milliseconds: number,
  done: () => void,
): () => void {
  let left = milliseconds;
  let since = 0;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const cancel = () => {
    unsubscribe();
    if (timer !== null) clearTimeout(timer);
  };
  const follow = () => {
    if (speed.get() > 0 && timer === null) {
      since = performance.now();
      timer = setTimeout(() => {
        cancel();
        done();
      }, left);
    } else if (speed.get() === 0 && timer !== null) {
      clearTimeout(timer);
      timer = null;
      left -= performance.now() - since;
    }
  };
  const unsubscribe = speed.subscribe(follow);
  follow();
  return cancel;
}
