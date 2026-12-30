import type { RefObject } from 'react';
import type { Speed } from '../../sim/contract';
import type { GameContext } from '../game';
import { useWindowEvent } from '../hooks';
import { PACES } from './Pace';
import { buildingIds } from './tables';
import { BLOWS, isFight } from './War';

interface KeyActions {
  pause: () => void;
  speed: (speed: Speed) => void;
  build: () => void;
  stores: () => void;
  people: () => void;
  log: () => void;
  guide: () => void;
  burn: () => void;
  horn: () => void;
  back: () => void;
  /** Enter, while no button is in focus. */
  goOn: () => void;
}

/** An encounter whose card can be read. The digits are its answers. */
export interface Asked {
  press(choice: number): void;
}

/**
 * The digits mean the speed until an encounter asks. Then a digit is an answer
 * only if the card could be read for a while and nobody has been hammering on
 * the digits: every single one starts the wait anew, except for one that could
 * not have done anything.
 */
export class Listening {
  static readonly DEAF_MS = 1_200;
  /** From this moment on a digit counts. */
  from: number;

  constructor(now: number) {
    this.from = now + Listening.DEAF_MS;
  }

  /** What becomes of a digit. */
  hear(now: number, locked: boolean): 'locked' | 'swallowed' | 'answer' {
    if (locked) return 'locked';
    const deaf = now < this.from;
    this.from = now + Listening.DEAF_MS;
    return deaf ? 'swallowed' : 'answer';
  }
}

/** Keyboard control of the play view, as listed in the field guide. */
export function useKeys(
  { session, view, act }: GameContext,
  covered: boolean,
  actions: KeyActions,
  asked: RefObject<Asked | null>,
): void {
  useWindowEvent('keydown', (event) => {
    if (covered || event.ctrlKey || event.metaKey || event.altKey) return;
    const { target } = event;
    if (target instanceof HTMLInputElement) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (key >= '1' && key <= '9' && key.length === 1 && asked.current) {
      event.preventDefault();
      asked.current.press(Number(key) - 1);
      return;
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
            h: actions.horn,
            f: () => act({ do: 'feed' }),
            s: () => act({ do: 'pet' }),
            x: () => act({ do: 'brace', on: !session.hud.get().beast.bracing }),
            m: () => {
              // After a fight they have laid them down already. Whoever wanted to say so does not call them up again.
              const hud = session.hud.get();
              if (isFight(hud)) act({ do: 'arms', on: !hud.war.arms });
            },
            l: actions.burn,
            b: actions.build,
            p: actions.people,
            j: actions.log,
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
