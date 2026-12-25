const STEPS: Partial<Record<string, 1 | -1>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };

/** The arrow keys walk through the buttons of a row, a menu or a dialog. */
export function walkButtons(event: React.KeyboardEvent<HTMLElement>): void {
  const step = STEPS[event.key];
  if (!step) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLElement>('button:not([hidden])')];
  const at = buttons.indexOf(document.activeElement as HTMLElement);
  // Somebody who writes or scrolls needs them for that.
  if (at < 0 && document.activeElement !== event.currentTarget) return;
  event.preventDefault();
  event.stopPropagation();
  const next = at < 0 ? (step > 0 ? 0 : buttons.length - 1) : (at + step + buttons.length) % buttons.length;
  buttons[next]?.focus();
}
