import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { layout } from '../scale';

const DELAY_MS = 220;
const GAP = 4;

/** One small sign for all elements with `data-tip`, for the mouse and for keyboard focus. */
export function Tips() {
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [text, setText] = useState('');
  const sign = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let timer = 0;
    // Focus that moves by itself, e.g. into a panel that opens, should not cover it with a sign.
    let tabbed = false;
    const onKey = (event: KeyboardEvent) => (tabbed = event.key === 'Tab');
    // Something that slides under a resting mouse was not asked about.
    let last = '';
    const moved = (event: Event) => {
      if (!(event instanceof PointerEvent)) return true;
      const at = `${event.clientX},${event.clientY}`;
      const same = at === last;
      last = at;
      return !same;
    };
    const aim = (event: Event) => {
      const element = (event.target as Element | null)?.closest?.<HTMLElement>('[data-tip]') ?? null;
      clearTimeout(timer);
      if (!moved(event) || !element) return setTarget(null);
      if (event.type === 'focusin' && !tabbed) return;
      timer = window.setTimeout(() => setTarget(element), DELAY_MS);
    };
    const away = () => {
      clearTimeout(timer);
      setTarget(null);
    };
    document.addEventListener('keydown', onKey, { capture: true });
    document.addEventListener('pointerover', aim);
    document.addEventListener('focusin', aim);
    document.addEventListener('focusout', away);
    document.addEventListener('pointerdown', away);
    return () => {
      away();
      document.removeEventListener('keydown', onKey, { capture: true });
      document.removeEventListener('pointerover', aim);
      document.removeEventListener('focusin', aim);
      document.removeEventListener('focusout', away);
      document.removeEventListener('pointerdown', away);
    };
  }, []);

  // The text can change while it is shown, e.g. a countdown, or its owner can vanish.
  useEffect(() => {
    if (!target) return;
    const read = () => (target.isConnected ? setText(target.dataset.tip ?? '') : setTarget(null));
    read();
    const timer = setInterval(read, 250);
    return () => clearInterval(timer);
  }, [target]);

  useLayoutEffect(() => {
    if (!target || !sign.current) return;
    const { scale, width, height, bar } = layout.get();
    const at = target.getBoundingClientRect();
    const own = sign.current.getBoundingClientRect();
    const [w, h] = [own.width / scale, own.height / scale];
    let x = (at.left + at.width / 2) / scale - w / 2;
    let y = at.top / scale > height / 2 ? at.top / scale - h - GAP : at.bottom / scale + GAP;
    // What stands below in a panel or a list of answers belongs to the choice, so the sign keeps off it.
    const panel = target.closest('.detail')?.getBoundingClientRect();
    const answers = target.closest('.answers')?.getBoundingClientRect();
    // Nor does it lie on what somebody is just being told about this.
    const words = document.querySelector('.hint')?.getBoundingClientRect();
    // Balance and load in the lower bar show what the sign beside a panel talks about.
    if (panel) [x, y] = [panel.left / scale - w - GAP, Math.min(at.top / scale, height - bar / scale - h - GAP)];
    else if (answers && answers.top / scale > h + GAP) y = answers.top / scale - h - GAP;
    else if (words && !target.closest('.hint') && x * scale < words.right && (x + w) * scale > words.left) {
      if (y * scale < words.bottom && (y + h) * scale > words.top) {
        y = at.top < words.top ? words.bottom / scale + GAP : words.top / scale - h - GAP;
      }
    }
    sign.current.style.left = `${Math.round(Math.min(width - w - GAP, Math.max(GAP, x)))}px`;
    sign.current.style.top = `${Math.round(Math.min(height - h - GAP, Math.max(GAP, y)))}px`;
  }, [target, text]);

  if (!target || !text) return null;
  // Dialogs live in the top layer, a popover is the way to be drawn above them.
  return (
    <div ref={show(sign)} className={text.includes('\n') ? 'tip titled' : 'tip'} popover="manual" role="tooltip">
      {text}
    </div>
  );
}

const show = (sign: React.RefObject<HTMLDivElement | null>) => (element: HTMLDivElement | null) => {
  sign.current = element;
  if (element && !element.matches(':popover-open')) element.showPopover();
};
