import { loadSession } from '../../web/src/game/session';
import type { GameSession } from '../../web/src/sim/contract';
import { changed, type State } from './states';

export * from './states';

/** A changed journey. */
export const edited = (text: string, change: (state: State) => void): GameSession => loadSession(changed(text, change));
