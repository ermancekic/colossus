import { useRef, type RefObject } from 'react';
import type { Speed } from '../../sim/contract';
import type { GameContext } from '../game';
import { useWindowEvent } from '../hooks';
import { PACES } from './Pace';
import { buildingIds } from './tables';
import { BLOWS } from './War';

interface KeyActions {
  pause: () => void;
  speed: (speed: Speed) => void;
  build: () => void;
  stores: () => void;
  people: () => void;
  guide: () => void;
  back: () => void;
  /** Enter, while no button is in focus. */
  goOn: () => void;
}

/** The answers of an encounter whose card can be read. */
export interface Asked {
  /** When it came up. */
  readonly since: number;
  readonly count: number;
  decide(choice: number): void;
}

/**
 * The digits mean the speed until an encounter asks. Then a digit is an answer
 * only if the card could be read for a while and nobody has been hammering on
 * the digits: every single one starts the wait anew.
 */
const DEAF_MS = 1_200;
export const isMeant = (now: number, since: number, lastDigit: number): boolean =>
  now - since >= DEAF_MS && now - lastDigit >= DEAF_MS;

/** Keyboard control of the play view, as listed in the short guide. */
export function useKeys(
  { session, view, act }: GameContext,
  covered: boolean,
  actions: KeyActions,
  asked: RefObject<Asked | null>,
): void {
  const lastDigit = useRef(-Infinity);
  useWindowEvent('keydown', (event) => {
    if (covered || event.ctrlKey || event.metaKey || event.altKey) return;
    const { target } = event;
    if (target instanceof HTMLInputElement) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (key >= '1' && key <= '9' && key.length === 1) {
      const now = performance.now();
      const meant = isMeant(now, asked.current?.since ?? 0, lastDigit.current);
      lastDigit.current = now;
      if (asked.current) {
        event.preventDefault();
        const choice = Number(key) - 1;
        if (meant && choice < asked.current.count) asked.current.decide(choice);
        return;
      }
    }
    // Space pauses even if a button is in focus. That is what Enter is for.
    if (event.repeat || (event.defaultPrevented && key !== ' ')) return;
    if (key === 'Enter' && target instanceof HTMLButtonElement) return;

    const pace = PACES.find((entry) => entry.key.toLowerCase() === key);
    const blow = BLOWS.find((entry) => entry.letter.toLowerCase() === key);
    const handled = pace
      ? () => act({ do: 'set_pace', pace: pace.pace })
      : blow
        ? () => act(blow.command)
        : {
            ' ': actions.pause,
            '1': () => actions.speed(1),
            '2': () => actions.speed(2),
            '3': () => actions.speed(3),
            h: () => act({ do: 'recall' }),
            f: () => act({ do: 'feed' }),
            s: () => act({ do: 'pet' }),
            x: () => act({ do: 'brace', on: !session.hud.get().beast.bracing }),
            m: () => act({ do: 'arms', on: !session.hud.get().war.arms }),
            l: () => act({ do: 'burn_road', building: null }),
            b: actions.build,
            p: actions.people,
            i: actions.stores,
            F1: actions.guide,
            Escape: actions.back,
            Enter: actions.goOn,
            ArrowLeft: () => walk(-1),
            ArrowRight: () => walk(1),
          }[key];
    if (!handled) return;
    event.preventDefault();
    handled();
  });

  /** Selects the next building along the back. */
  function walk(step: 1 | -1): void {
    if (view.placing.get()) return;
    const ids = buildingIds(session);
    const selection = view.selection.get();
    const at = selection?.type === 'building' ? ids.indexOf(selection.id) : -1;
    const next = at < 0 ? (step > 0 ? 0 : ids.length - 1) : (at + step + ids.length) % ids.length;
    if (ids[next] !== undefined) view.selection.set({ type: 'building', id: ids[next] });
  }
}
