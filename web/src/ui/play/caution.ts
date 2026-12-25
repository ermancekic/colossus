import { useCallback, useEffect, useRef } from 'react';
import type { Event } from '../../generated/types';
import type { GameSession, Speed } from '../../sim/contract';
import { caution } from '../settings';

type Kind = Event['ev'];
/** What nobody should have to face, or read, at triple speed. */
const BEGINS: ReadonlySet<Kind> = new Set<Kind>(['raid_coming', 'hounds_coming', 'demands_life', 'encounter_opens']);
const ENDS: ReadonlySet<Kind> = new Set<Kind>(['raid_ends', 'hounds_gone', 'offering_made', 'devoured']);

/**
 * Time slows down to normal when danger or a decision comes, and goes on as
 * before once it is over. Returns what goes on: how an encounter ended is to be
 * read first, so the card says when.
 */
export function useCaution(session: GameSession): () => void {
  const before = useRef<Speed | null>(null);
  const goOn = useCallback(() => {
    // Whoever has chosen a speed in the meantime keeps it.
    if (before.current !== null && session.speed.get() === 1) session.setSpeed(before.current);
    before.current = null;
  }, [session]);
  useEffect(
    () =>
      session.onEvents((events) => {
        const speed = session.speed.get();
        if (speed > 1 && caution.get() && events.some(({ ev }) => BEGINS.has(ev))) {
          before.current = speed;
          session.setSpeed(1);
        } else if (events.some((event) => ENDS.has(event.ev) || (event.ev === 'encounter_ends' && event.by_itself)))
          goOn();
      }),
    [session, goOn],
  );
  return goOn;
}
