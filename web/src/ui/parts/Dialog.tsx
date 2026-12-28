import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { t } from '../../i18n';
import { sounds, type SoundName } from '../../sound';
import { useWindowEvent } from '../hooks';
import { Button } from './Button';
import { walkButtons } from './walk';

interface DialogProps {
  title: string;
  /** Esc and the close button. A dialog without it has to be answered. */
  onClose?: () => void;
  /** What Esc means where there is no close button. */
  onEscape?: () => void;
  /**
   * It has come by itself, so whoever is just pausing or steering must not
   * press anything in it: no button has the focus, and Enter waits a moment.
   */
  unasked?: boolean;
  /** What can be heard when it opens. */
  sound?: SoundName;
  className?: string;
  children: ReactNode;
}

const UNASKED_MS = 1_000;

/** All that are open, the topmost last. */
const stack: HTMLDialogElement[] = [];

const types = (target: EventTarget | null) => target instanceof HTMLInputElement;

/** The browser keeps the focus inside and hands it back to where it was afterwards. */
export function Dialog({
  title,
  onClose,
  onEscape = onClose,
  unasked = false,
  sound = 'ui/open',
  className = '',
  children,
}: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const since = useRef(0);
  // A layout effect, because the focus can only go back while the dialog is still in the page.
  useLayoutEffect(() => {
    const element = dialog.current!;
    const show = () => {
      if (!element.open) element.showModal();
      // The browser takes the first control, which is not always the one that matters.
      if (unasked) element.focus();
      else element.querySelector<HTMLElement>('[data-first]')?.focus();
    };
    // When Esc is pressed again and again, the browser closes a dialog without asking.
    element.addEventListener('close', show);
    stack.push(element);
    since.current = performance.now();
    show();
    sounds.play(sound);
    return () => {
      sounds.play('ui/close');
      element.removeEventListener('close', show);
      stack.splice(stack.indexOf(element), 1);
      element.close();
    };
  }, [unasked, sound]);

  // Before everything else in the page: what lies behind a dialog hears no key.
  useWindowEvent(
    'keydown',
    (event) => {
      if (stack.at(-1) !== dialog.current) return;
      const inside = dialog.current!.contains(event.target as Node);
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopImmediatePropagation();
        if (!event.repeat) onEscape?.();
      } else if (event.key === ' ' && !types(event.target)) event.preventDefault();
      else if (event.key === 'Enter' && unasked && performance.now() - since.current < UNASKED_MS)
        event.preventDefault();
      if (!inside) event.stopImmediatePropagation();
    },
    { capture: true },
  );
  return (
    <dialog
      ref={dialog}
      className={`dialog ${className}`}
      aria-label={title}
      tabIndex={-1}
      onCancel={(event) => event.preventDefault()}
      onKeyDown={(event) => {
        walkButtons(event);
        event.stopPropagation();
      }}
    >
      <h2>{title}</h2>
      {children}
      {/* Last, because the first control gets the focus when the dialog opens. */}
      {onClose && <Button icon="close" tip={t.common.close} className="corner" onClick={onClose} />}
    </dialog>
  );
}
