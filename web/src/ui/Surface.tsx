import type { CSSProperties, ReactNode } from 'react';
import { useReadable } from './hooks';
import { layout } from './scale';

/** Covers the window. Inside, one CSS pixel is one art pixel. */
export function Surface({ children }: { children: ReactNode }) {
  const { scale, width, height, compact, low, flat } = useReadable(layout);
  return (
    <div
      className={`surface ${compact ? 'compact' : ''} ${low ? 'low' : ''} ${flat ? 'flat' : ''}`}
      style={
        { zoom: scale, '--density': `${scale}x`, '--width': `${width}px`, '--height': `${height}px` } as CSSProperties
      }
      // Buttons would keep the focus after a click, and the space bar would press them instead of pausing.
      onPointerDown={(event) => {
        if ((event.target as Element).closest('button')) event.preventDefault();
      }}
    >
      {children}
    </div>
  );
}
