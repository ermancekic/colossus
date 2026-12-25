/**
 * There is one place for something big below the belt, and this decides who has
 * it. Whoever loses waits as a chip with its name and the time that is left.
 */

/** Everything that would like to have it, the most urgent first. */
export const CLAIMS = ['demand', 'shaking', 'raid', 'tale', 'fork', 'ending', 'hint'] as const;
export type Claim = (typeof CLAIMS)[number];
export type Claims = Readonly<Partial<Record<Claim, boolean>>>;

/** Whoever does not look now loses somebody. */
export const isUrgent = (claim: Claim): boolean => claim === 'demand' || claim === 'shaking' || claim === 'raid';

/** An encounter and what came of it: they come with a picture, and stand beside the town wherever there is room. */
export const isStory = (claim: Claim | null): boolean => claim === 'tale' || claim === 'ending';

export interface Slot {
  readonly card: Claim | null;
  readonly chips: readonly Claim[];
}

/**
 * `folded` are those that can only be a chip for now, `asked` is what the
 * player has brought to the front. `covered`: something has been opened where
 * the stories stand. Theirs is still the turn, nobody else jumps up for that.
 */
export function share(there: Claims, folded: Claims, asked: Claim | null, covered = false): Slot {
  const waiting = CLAIMS.filter((claim) => there[claim]);
  const next = asked !== null && there[asked] ? asked : (waiting.find((claim) => !folded[claim]) ?? null);
  const card = covered && isStory(next) ? null : next;
  // A hint has all the time of the world and nothing to count down.
  return { card, chips: waiting.filter((claim) => claim !== card && claim !== 'hint') };
}

/** Whether what the player looks at has to make room: it is over, or something more urgent has come. */
export function givesWay(asked: Claim, before: Claims, now: Claims): boolean {
  const more = CLAIMS.slice(0, CLAIMS.indexOf(asked));
  return !now[asked] || more.some((claim) => now[claim] && !before[claim]);
}
