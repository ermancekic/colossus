import { useEffect, type CSSProperties, type ReactNode } from 'react';
import { language, useTexts } from '../i18n';
import { useReadable } from './hooks';
import { layout } from './scale';

/** Covers the window. Inside, one CSS pixel is one art pixel. */
export function Surface({ children }: { children: ReactNode }) {
  const { scale, height, compact } = useReadable(layout);
  const chosen = useReadable(language);
  const t = useTexts();
  useEffect(() => {
    document.documentElement.lang = chosen;
  }, [chosen, t]);
  return (
    <div
      className={compact ? 'surface compact' : 'surface'}
      style={{ zoom: scale, '--height': `${height}px` } as CSSProperties}
      // Buttons would keep the focus after a click, and the space bar would press them instead of pausing.
      onPointerDown={(event) => {
        if ((event.target as Element).closest('button')) event.preventDefault();
      }}
    >
      {children}
    </div>
  );
}
