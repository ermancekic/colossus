import { useEffect, useState } from 'react';
import type { Biome } from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useSelect } from '../hooks';

const SHOWN_MS = 5_500;

export interface Leg {
  leg: number;
  legs: number;
  biome: Biome;
}

/** The stretch of road that has just begun, for a few seconds. */
export function useNewLeg(session: GameSession, away: boolean): Leg | null {
  const { leg, legs, biome } = useSelect(session.hud, ({ route }) => ({
    leg: route.leg,
    legs: route.legs,
    biome: route.biome,
  }));
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (away) return;
    setShown(true);
    const timer = setTimeout(() => setShown(false), SHOWN_MS);
    return () => clearTimeout(timer);
  }, [leg, away]);
  return shown && !away ? { leg, legs, biome } : null;
}

export function LegTitle({ leg, legs, biome }: Leg) {
  return (
    <p key={leg} className="leg-title" role="status">
      <strong>{t.legTitle(biome)}</strong>
      {t.belt.legs(leg + 1, legs)}
    </p>
  );
}
