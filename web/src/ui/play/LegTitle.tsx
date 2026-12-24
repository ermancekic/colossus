import { useEffect, useState } from 'react';
import type { Biome } from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useSelect } from '../hooks';

const SHOWN_MS = 5_500;

export interface Leg {
  leg: number;
  biome: Biome;
}

/** The stretch of road that has just begun, for a few seconds. */
export function useNewLeg(session: GameSession, away: boolean): Leg | null {
  const { leg, biome } = useSelect(session.hud, ({ route }) => ({ leg: route.leg, biome: route.biome }));
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (away) return;
    setShown(true);
    const timer = setTimeout(() => setShown(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [leg, away]);
  return shown && !away ? { leg, biome } : null;
}

export function LegTitle({ leg, biome }: Leg) {
  return (
    <strong key={leg} className="leg-title" role="status">
      {t.legTitle(biome)}
    </strong>
  );
}
