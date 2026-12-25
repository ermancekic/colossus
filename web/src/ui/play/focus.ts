import { useEffect, useRef } from 'react';

let byKeyboard = false;
// Esc also ends what was begun with the mouse. Whoever opens something with a key goes on with the keys.
addEventListener('keydown', ({ key }) => (byKeyboard ||= key !== 'Escape'), { capture: true });
addEventListener('pointerdown', () => (byKeyboard = false), { capture: true });

/**
 * For panels that open beside the game: with the keyboard, the focus moves
 * into the panel and goes back to where it was once the panel closes.
 */
export function usePanelFocus<T extends HTMLElement>(what: unknown = null) {
  const panel = useRef<T>(null);
  useEffect(() => {
    if (!byKeyboard) return;
    const before = document.activeElement;
    const element = panel.current!;
    // Without a natural first choice the panel itself: the next Tab goes inside, and the space bar still pauses.
    (element.querySelector<HTMLElement>('[data-first]') ?? element).focus();
    return () => {
      // Somebody who has moved on by now keeps the focus.
      const lost = document.activeElement === document.body || element.contains(document.activeElement);
      if (lost && before instanceof HTMLElement && before.isConnected) before.focus();
    };
  }, [what]);
  return panel;
}
