import type { GameContext } from '../game';
import { useWindowEvent } from '../hooks';
import { PACES } from './Pace';
import { buildingIds } from './tables';
import { BLOWS } from './War';

interface KeyActions {
  pause: () => void;
  build: () => void;
  stores: () => void;
  people: () => void;
  guide: () => void;
  back: () => void;
}

/** Keyboard control of the play view, as listed in the short guide. */
export function useKeys({ session, view, act }: GameContext, covered: boolean, actions: KeyActions): void {
  useWindowEvent('keydown', (event) => {
    if (covered || event.repeat || event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
    const { target } = event;
    if (target instanceof HTMLInputElement) return;
    const key = event.key.length === 1 ? event.key.toLowerCase() : event.key;
    // A focused button is pressed with the space bar.
    if (key === ' ' && target instanceof HTMLButtonElement) return;

    const pace = PACES.find((entry) => entry.key.toLowerCase() === key);
    const blow = BLOWS.find((entry) => entry.letter.toLowerCase() === key);
    const handled = pace
      ? () => act({ do: 'set_pace', pace: pace.pace })
      : blow
        ? () => act(blow.command)
        : {
            ' ': actions.pause,
            '1': () => session.setSpeed(1),
            '2': () => session.setSpeed(2),
            '3': () => session.setSpeed(3),
            h: () => act({ do: 'recall' }),
            f: () => act({ do: 'feed' }),
            s: () => act({ do: 'pet' }),
            x: () => act({ do: 'brace', on: !session.hud.get().beast.bracing }),
            m: () => act({ do: 'arms', on: !session.hud.get().war.arms }),
            b: actions.build,
            p: actions.people,
            i: actions.stores,
            F1: actions.guide,
            Escape: actions.back,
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
