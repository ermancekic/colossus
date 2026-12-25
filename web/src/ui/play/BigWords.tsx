import type { Words } from './sky';

export function BigWords({ words: { title, line, dark } }: { words: Words }) {
  return (
    <p className={`big-words ${dark ? 'dark' : ''} ${title ? '' : 'small'}`} role="status">
      {title && <strong>{title}</strong>}
      {line}
    </p>
  );
}
