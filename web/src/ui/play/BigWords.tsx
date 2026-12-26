import { useEffect, useState } from 'react';
import { afterRunning } from '../../game/countdown';
import { useGame } from '../game';
import { lastsOf, type Words } from './sky';

/** How long the title stands alone where there is room for one line only. */
const TITLE_MS = 2_000;

/**
 * `thin`: in the size of all other words, first the title and then what it means.
 * It lies on the roofs then, so it brings a board of its own.
 */
export function BigWords({ words, thin }: { words: Words; thin: boolean }) {
  const { title, line, more, heavy, dark } = words;
  const { session } = useGame();
  const [titled, setTitled] = useState(title !== undefined);
  const turns = thin && titled && line !== undefined;
  useEffect(() => (turns ? afterRunning(session, TITLE_MS, () => setTitled(false)) : undefined), [session, turns]);
  const classes = ['big-words', dark && 'dark', thin && 'thin panel', !title && 'small'].filter(Boolean).join(' ');
  const style = { animationDuration: `${lastsOf(words)}ms` };
  if (thin)
    return (
      <p className={classes} style={style} role="status">
        {titled ? title : line}
      </p>
    );
  return (
    <p className={classes} style={style} role="status">
      {title && <strong>{title}</strong>}
      {heavy ? <span className="big">{line}</span> : [line, more].filter(Boolean).join(' ')}
    </p>
  );
}
