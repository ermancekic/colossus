import type { Hud } from '../../generated/types';
import { inDanger, isStill } from './danger';
import { isDry } from './dunes';
import { isHush } from './Hush';
import { isWading } from './tide';
import { isCalled, isHosted } from './wood';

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

/** What else has the eyes or the hands of the player. */
export interface Hands {
  /** Wide cards lie on the road. */
  low: boolean;
  placing: boolean;
  building: boolean;
  danger: boolean;
  forkFolded: boolean;
  /** The fork can wait for something else, see below. */
  forkWaits: boolean;
  /** Large words are in the sky. */
  speaking: boolean;
  /** An encounter was open before the words came. */
  reading: boolean;
  /** We stand for an encounter, and see what is done there. */
  working: boolean;
  /** The whole city walks past, and what came of the encounter tells of nothing else. */
  parade: boolean;
  /** A hint that has to be known before the city gets up, and could not be read yet. */
  lesson: boolean;
  /** We are in a deep, or the wood calls some of us. */
  moment: boolean;
  /** One of the first steps stands in the sky. It goes on speaking while its hearer does what it says. */
  teaching: boolean;
}

/** What may only be a chip for now, because the player has the hands full or something else is being told. */
export function foldedOf(hands: Hands): Claims {
  const { low, placing, building, danger, forkFolded, speaking, reading, working, parade, lesson, moment, teaching } =
    hands;
  return {
    tale: placing || building || (speaking && !reading),
    // On the road it would lie on the fight.
    fork: forkFolded || hands.forkWaits || placing || (low && (building || danger)) || speaking,
    // Nobody reads while there is danger.
    ending: placing || building || danger || speaking || parade || lesson || moment,
    hint: (!teaching && (placing || (low && building))) || danger || speaking || parade || working || moment,
  };
}

/** The fork is so near, in ticks, that it no longer waits for anybody. Whoever has to choose between two lands reads for a while. */
const FORK_PRESSES = 250;
/** In a land that wants to be looked at its card opens only this shortly before, in ticks. */
const FORK_OPENS = 350;

/**
 * Something is worth more than the fork, for as long as that can wait: whoever
 * listens for us, has got up in the shade or sits down beside us, an encounter we stand for, a city nobody has seen before.
 * `held`: something else that the summary does not know of.
 */
export function forkWaits(
  { route, beast, encounter, land, war }: Pick<Hud, 'route' | 'war' | 'beast' | 'encounter' | 'land'>,
  held: boolean,
): boolean {
  // Nobody lets go of a friend to read a card. There was time for that before.
  if (isCalled({ land })) return true;
  const left = route.fork?.ticks ?? 0;
  const told = isHush({ war }) || isDry({ war }) || isHosted({ war });
  if (held || told || isWading({ land }) || encounter?.state === 'busy') return isStill(beast) || left > FORK_PRESSES;
  return land !== null && left > FORK_OPENS;
}

/**
 * The fork stands on the belt as well, and there it hides nothing: in a fight on a
 * small screen once the way is chosen, and wherever the light gets those from the
 * shade, for as long as the fork can wait. `dawn`: it is the first of the morning.
 * And once the wood calls somebody nothing hangs over the houses that is decided.
 */
export function tokenIsEnough(hud: Hud, low: boolean, dawn: boolean): boolean {
  const chosen = (hud.route.fork?.choice ?? null) !== null;
  return (chosen && (isCalled(hud) || (low && inDanger(hud)))) || ((isDry(hud) || dawn) && forkWaits(hud, true));
}
