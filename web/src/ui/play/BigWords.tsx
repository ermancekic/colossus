import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useSelect } from '../hooks';

const SHOWN_MS = 5_500;

interface Words {
  /** Different words begin anew. */
  key: string;
  title: string;
  /** What it means, below. */
  line?: string;
  dark?: boolean;
}

/** What deserves the whole sky for a few seconds: a new landscape, or a redder beast. */
export function useBigWords(session: GameSession, away: boolean): Words | null {
  const { leg, biome } = useSelect(session.hud, ({ route }) => ({ leg: route.leg, biome: route.biome }));
  const [words, setWords] = useState<Words | null>(null);
  useEffect(() => {
    if (!away) setWords({ key: `leg${leg}`, title: t.legTitle(biome) });
  }, [leg, biome, away]);
  useEffect(
    () =>
      session.onEvents((events) => {
        const rise = events.find((event) => event.ev === 'red_rises');
        if (rise)
          setWords({
            key: `red${rise.stage}`,
            title: t.red.stages[rise.stage]!,
            line: t.events.red_rises([rise], session.beastName),
            dark: true,
          });
      }),
    [session],
  );
  useEffect(() => {
    if (!words) return;
    const timer = setTimeout(() => setWords(null), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [words]);
  return away ? null : words;
}

export function BigWords({ title, line, dark }: Omit<Words, 'key'>) {
  return (
    <p className={dark ? 'big-words dark' : 'big-words'} role="status">
      <strong>{title}</strong>
      {line}
    </p>
  );
}
