import { createContext, use } from 'react';
import type { Command, Hud } from '../generated/types';
import type { Observable } from '../game/observable';
import type { ViewState } from '../game/view-state';
import type { GameSession } from '../sim/contract';
import { useSelect } from './hooks';

/** What the parts of the play view share. */
export interface GameContext {
  readonly session: GameSession;
  readonly view: ViewState;
  /** The keys that what is being said right now asks for, see Voice.tsx. They hop on their buttons. */
  readonly named: Observable<string>;
  /** Sends a command and tells the player if it was refused. */
  act(command: Command): boolean;
  /** Opens the question who is to be given at the altar. */
  askForLife(): void;
}

export const Game = createContext<GameContext | null>(null);

export function useGame(): GameContext {
  const game = use(Game);
  if (!game) throw new Error('outside of a game');
  return game;
}

/** Part of the summary that comes five times a second. */
export const useHud = <T>(select: (hud: Hud) => T): T => useSelect(useGame().session.hud, select);
