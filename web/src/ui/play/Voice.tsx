import { useEffect, useState } from 'react';
import { afterRunning } from '../../game/countdown';
import type { SaveError } from '../../save';
import { useGame } from '../game';
import { Bar } from '../parts/Bar';
import { Keyed, keysIn } from '../parts/Keyed';
import { Icon } from '../parts/Sprite';
import { BurnRoad } from './BurnRoad';
import type { Detail } from './details';
import { useTold, type Told } from './told';

/** So long something is said. After that its sign is enough. */
const SAYS_MS = 9_000;
/** What has been over for so long is said again when it comes back. */
const FORGETS_MS = 45_000;

/** From this level on somebody has to hear of it, and from this one on whatever else is being told. */
const SOON = 2;
const NOW = 3;

/** Whoever forgets the Frost over a fight dies of it, and a chain holds until somebody does something about it. */
const NEVER_FORGOTTEN: ReadonlySet<string> = new Set(['frost_near', 'chained']);

/**
 * Who speaks: the most pressing that has not been said yet, up to which level is
 * in `said`. What is bad enough or runs out of time goes on speaking. `quiet`:
 * something else is being read, and only what cannot wait breaks in.
 */
export const speakerOf = (told: readonly Told[], said: Readonly<Record<string, number>>, quiet: boolean): Told | null =>
  told.find(
    (one) =>
      (one.level >= (quiet ? NOW : SOON) || NEVER_FORGOTTEN.has(one.key)) &&
      (goesOn(one) || one.level > (said[one.key] ?? 0)),
  ) ?? null;

const goesOn = ({ level, stays }: Told): boolean => stays === true || level >= NOW;

function useSpeaker(told: readonly Told[], quiet: boolean): Told | null {
  const { session } = useGame();
  const [said, setSaid] = useState<Readonly<Record<string, number>>>({});
  const speaks = speakerOf(told, said, quiet);
  const key = speaks && !goesOn(speaks) ? speaks.key : null;
  const level = speaks?.level ?? 0;
  useEffect(
    () =>
      key === null
        ? undefined
        : afterRunning(session, SAYS_MS, () => setSaid((before) => ({ ...before, [key]: level }))),
    [session, key, level],
  );
  const gone = Object.keys(said)
    .filter((one) => !told.some((other) => other.key === one))
    .join('\n');
  useEffect(() => {
    if (gone === '') return;
    const forget = gone.split('\n');
    return afterRunning(session, FORGETS_MS, () =>
      setSaid((before) => Object.fromEntries(Object.entries(before).filter(([one]) => !forget.includes(one)))),
    );
  }, [session, gone]);
  return speaks;
}

interface VoiceProps {
  saveError: SaveError | null;
  onOpen: (detail: Detail) => void;
  /** Something else is being read. */
  quiet: boolean;
  /** One line has to do: there is fighting. */
  brief: boolean;
  /** There is no room for long lines. */
  narrow: boolean;
  /** The road can be set on fire elsewhere. */
  burning: boolean;
}

/**
 * The one line that speaks, always in the same place below the belt: what
 * matters most now, and what helps. The keys it names hop on their buttons.
 */
export function Voice({ saveError, onOpen, quiet, brief, narrow, burning }: VoiceProps) {
  const { named } = useGame();
  const speaks = useSpeaker(useTold(saveError, onOpen), quiet);
  const keys = speaks ? keysIn(`${speaks.text} ${speaks.remedy ?? ''}`) : '';
  useEffect(() => {
    named.set(keys);
    return () => named.set('');
  }, [named, keys]);
  if (!speaks) return null;
  const { key, level, icon, text, remedy, bar, onShow } = speaks;
  const words = (
    <>
      <Icon name={icon} className={brief ? undefined : 'twice'} />
      <span className="voice-words">
        <strong>
          <Keyed text={brief || narrow ? speaks.brief : text} />
        </strong>
        {remedy && !brief && (
          <span className="remedy">
            <Keyed text={remedy} />
          </span>
        )}
      </span>
      {bar && <Bar value={bar.value} tone={bar.granted ? 'good' : undefined} label={text} text={text} />}
    </>
  );
  return (
    <section
      key={key}
      className={`panel strip voice level-${level} ${brief ? 'brief' : ''}`}
      role="status"
      data-tip={brief ? [text, remedy].filter(Boolean).join('\n') : speaks.about}
    >
      {onShow ? (
        <button type="button" onClick={onShow}>
          {words}
        </button>
      ) : (
        words
      )}
      {key === 'frost_near' && !burning && <BurnRoad narrow />}
    </section>
  );
}
