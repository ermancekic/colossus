/** How long the picture tells the end of a journey by itself, before the numbers come. */
import type { Outcome } from '../generated/types';

const ARRIVAL_MS = 9_000;
const DEFEAT_MS = 4_000;
/** Counted from when the ice has closed over the beast. How it does that is told by world/beast/freezing.ts. */
const FROZEN_MS = 5_600;
/** Nobody waits longer than this for the ice. */
const PATIENCE_MS = 40_000;

/** The cold has killed the beast. Then the picture shows how. */
export const isFrozen = (outcome: Pick<Outcome, 'kind' | 'cause'> | null): boolean =>
  outcome?.kind === 'beast_died' && outcome.cause === 'frost';

/** `still`: a beast that freezes does not move any more. */
export function toldIn(outcome: Outcome, still: boolean): number {
  if (outcome.kind === 'arrived' || outcome.kind === 'arrived_red') return ARRIVAL_MS;
  if (!isFrozen(outcome)) return DEFEAT_MS;
  return still ? FROZEN_MS : PATIENCE_MS;
}
