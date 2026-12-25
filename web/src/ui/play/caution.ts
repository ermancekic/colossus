import { useEffect } from 'react';
import type { Event } from '../../generated/types';
import type { GameSession, Speed } from '../../sim/contract';
import { caution } from '../settings';

type Kind = Event['ev'];
/** What nobody should have to face at triple speed. */
const BEGINS: ReadonlySet<Kind> = new Set<Kind>(['raid_coming', 'hounds_coming', 'demands_life']);
const ENDS: ReadonlySet<Kind> = new Set<Kind>(['raid_ends', 'hounds_gone', 'offering_made', 'devoured']);

/** Time slows down to normal when danger comes, and goes on as before once it is over. */
export function useCaution(session: GameSession): void {
  useEffect(() => {
    let before: Speed | null = null;
    return session.onEvents((events) => {
      if (!caution.get()) return;
      const speed = session.speed.get();
      if (speed > 1 && events.some(({ ev }) => BEGINS.has(ev))) {
        before = speed;
        session.setSpeed(1);
      } else if (events.some(({ ev }) => ENDS.has(ev))) {
        // Whoever has chosen a speed in the meantime keeps it.
        if (before !== null && speed === 1) session.setSpeed(before);
        before = null;
      }
    });
  }, [session]);
}
