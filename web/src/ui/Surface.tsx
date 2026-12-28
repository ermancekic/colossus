import type { CSSProperties, ReactNode } from 'react';
import { sounds, type SoundName } from '../sound';
import { useReadable } from './hooks';
import { layout } from './scale';

/** Every button can be heard, whatever it does. `data-sound` names something else than a tap, or nothing. */
function tap({ target }: { target: EventTarget }): void {
  const button = (target as Element).closest('button');
  if (!button) return;
  const { sound } = button.dataset;
  if (button.ariaDisabled === 'true') sounds.play('ui/refuse');
  else if (sound !== '') sounds.play((sound as SoundName | undefined) ?? 'ui/tap');
}

/** Covers the window. Inside, one CSS pixel is one art pixel. */
export function Surface({ children }: { children: ReactNode }) {
  const { scale, width, height, compact, low, flat } = useReadable(layout);
  return (
    <div
      className={`surface ${compact ? 'compact' : ''} ${low ? 'low' : ''} ${flat ? 'flat' : ''}`}
      style={
        { zoom: scale, '--density': `${scale}x`, '--width': `${width}px`, '--height': `${height}px` } as CSSProperties
      }
      onClickCapture={tap}
      // Buttons would keep the focus after a click, and the space bar would press them instead of pausing.
      onPointerDown={(event) => {
        if ((event.target as Element).closest('button')) event.preventDefault();
      }}
    >
      {children}
    </div>
  );
}
