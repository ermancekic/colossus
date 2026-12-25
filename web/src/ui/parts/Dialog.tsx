import { useLayoutEffect, useRef, type ReactNode } from 'react';
import { t } from '../../i18n';
import { Button } from './Button';

interface DialogProps {
  title: string;
  /** Esc and the close button. A dialog without it has to be answered. */
  onClose?: () => void;
  className?: string;
  children: ReactNode;
}

/** The browser keeps the focus inside and hands it back to where it was afterwards. */
export function Dialog({ title, onClose, className = '', children }: DialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  // A layout effect, because the focus can only go back while the dialog is still in the page.
  useLayoutEffect(() => {
    const element = dialog.current!;
    element.showModal();
    // The browser takes the first control, which is not always the one that matters.
    element.querySelector<HTMLElement>('[data-first]')?.focus();
    return () => element.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className={`dialog ${className}`}
      aria-label={title}
      onCancel={(event) => {
        event.preventDefault();
        onClose?.();
      }}
      onKeyDown={(event) => event.stopPropagation()}
    >
      <h2>{title}</h2>
      {children}
      {/* Last, because the first control gets the focus when the dialog opens. */}
      {onClose && <Button icon="close" tip={t.common.close} className="corner" onClick={onClose} />}
    </dialog>
  );
}
