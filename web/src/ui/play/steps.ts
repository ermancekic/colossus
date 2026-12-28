/**
 * The first steps: one thing to do at a time, until all of them have been done
 * once. Whoever does something without being asked has learned it as well.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import type { BuildingKind, Event, Hud, JobHud, SiteHud } from '../../generated/types';
import { GOODS } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useReadable, useSelect } from '../hooks';
import type { IconName } from '../parts/Sprite';
import { learnedSteps, STEPS, type StepId } from '../settings';
import { inDanger } from './danger';
import { lookOf } from './prospect';

/** What the player is busy with. */
export interface Busy {
  /** The buildings are open. */
  readonly building: boolean;
  /** A place is being chosen for one of them. */
  readonly placing: boolean;
}

/** What keeps others off, and the jobs of those who stand on it. */
const WATCHES: ReadonlySet<BuildingKind> = new Set<BuildingKind>(['guardhouse', 'nest', 'ballista', 'kettle']);
const KEEPS_WATCH: ReadonlySet<JobHud['job']> = new Set<JobHud['job']>(['guard', 'bowman']);
const WOOD = GOODS.indexOf('wood');
const STONE = GOODS.indexOf('stone');
/** Wood for a Tent and for whatever keeps watch, and stone for a Guardhouse. */
const TENT = 10;
const WATCH = 16;
const GUARDHOUSE = 4;
/** Units ahead from which on a token is no longer hidden behind the little beast on the belt. */
const CLEAR = 200;
/** Ticks of lead that somebody who has just begun can spare for a rest. */
const LEAD = 1_000;
/** From this stretch on somebody comes for what we have. */
const WATCHFUL = 1;
/** Whoever has come this far knows the way. */
const EXPERIENCED = 3;

/** Whom or what we can still reach: best what is not hidden behind the little beast, and what is near rather than far. */
function nearest(sites: readonly SiteHud[]): SiteHud | undefined {
  const open = sites.filter(({ ahead, mirage, marked }) => ahead > 0 && !mirage && !marked);
  const now = open.filter(({ chance }) => chance === 'now');
  return now.find(({ ahead }) => ahead > CLEAR) ?? now[0] ?? open.find(({ chance }) => chance === 'coming');
}
const gatherable = ({ route }: Hud) => nearest(route.sites.filter(({ kind }) => kind !== 'travellers'));
const camp = ({ route }: Hud) => nearest(route.sites.filter(({ kind }) => kind === 'travellers'));
/** Permille of the stores from which on nobody goes down for what is left there. */
const NEARLY_FULL = 850;
/** Somebody is down there, or goes there again. For a moment all of them can be up here with their loads. */
const isGathering = ({ route, people, stores: { used, capacity } }: Hud) =>
  people.on_ground > 0 ||
  route.sites.some(
    (site) =>
      site.crew > 0 || (lookOf(site) === 'marked' && site.chance === 'now' && used * 1000 < capacity * NEARLY_FULL),
  );
/** Somebody waits ahead, and we have no bed for them. */
const lacksBed = (hud: Hud) => camp(hud) !== undefined && !hud.people.room;

type Known = readonly StepId[];

/** When there is something to learn it from. */
const WHEN: Readonly<Record<StepId, (hud: Hud, known: Known) => boolean>> = {
  gather: (hud) => gatherable(hud) !== undefined,
  rest: ({ people, beast, frost }) => people.on_ground > 0 && beast.pace !== 'rest' && frost.lead > LEAD,
  on: (hud, known) =>
    known.includes('rest') && hud.beast.pace === 'rest' && (!isGathering(hud) || hud.frost.lead < LEAD),
  tent: ({ stores }) => stores.amounts[WOOD]! >= TENT,
  beast: ({ beast }, known) => known.includes('tent') && beast.pet_wait === 0,
  people: (hud, known) =>
    known.includes('tent') && (lacksBed(hud) ? hud.stores.amounts[WOOD]! >= TENT : camp(hud) !== undefined),
  watch: ({ route, stores }) => route.leg >= WATCHFUL && stores.amounts[WOOD]! >= WATCH,
  // Not on every road somebody waits.
  end: ({ route }, known) =>
    route.leg >= EXPERIENCED || STEPS.every((id) => id === 'end' || id === 'people' || known.includes(id)),
};
/** What cannot wait comes first: somebody is down there, or stands by the road. */
const URGENCY: readonly StepId[] = ['on', 'rest', 'people', 'gather', 'tent', 'beast', 'watch', 'end'];

/** What shows that it has been done. An event tells the rest. */
const DONE: Partial<Record<StepId, (hud: Hud, known: Known) => boolean>> = {
  gather: ({ route }) => route.sites.some(({ kind, marked }) => marked && kind !== 'travellers'),
  rest: ({ people, beast }) => beast.pace === 'rest' && people.on_ground > 0,
  on: ({ beast }, known) => known.includes('rest') && beast.pace !== 'rest',
  people: ({ route }) => route.sites.some(({ kind, marked }) => marked && kind === 'travellers'),
  watch: ({ people }) => people.jobs.some(({ job, slots }) => slots > 0 && KEEPS_WATCH.has(job)),
};
export function toldBy(event: Event): StepId | null {
  switch (event.ev) {
    case 'building_placed':
      if (WATCHES.has(event.kind)) return 'watch';
      return event.kind === 'tent' || event.kind === 'house' ? 'tent' : null;
    case 'petted':
      return 'beast';
    case 'joined':
      return 'people';
    default:
      return null;
  }
}

/** What to do now, `null` if everything has been done or nothing of it can be. */
export function stepOf(hud: Hud, { building, placing }: Busy, known: Known): StepId | null {
  if (inDanger(hud)) return null;
  const due = URGENCY.filter((id) => !known.includes(id) && WHEN[id](hud, known));
  // Whoever has begun to build is not called away from it.
  const built = (id: StepId) => id === 'tent' || id === 'watch' || (id === 'people' && lacksBed(hud));
  return ((building || placing) && due.find(built)) || (due[0] ?? null);
}

/** What can be seen to have been done. */
export const doneOf = (hud: Hud, known: Known): readonly StepId[] =>
  STEPS.filter((id) => !known.includes(id) && DONE[id]?.(hud, known));

/**
 * The building somebody is asked to take now, `null` if it is about something else.
 * Where the back has no room for it any more a High Deck comes first.
 */
export function asksFor(id: StepId, hud: Hud, fits: (kind: BuildingKind) => boolean): BuildingKind | null {
  const wanted: BuildingKind[] =
    id === 'tent' || (id === 'people' && lacksBed(hud))
      ? ['tent']
      : id === 'watch'
        ? hud.stores.amounts[STONE]! < GUARDHOUSE
          ? ['nest']
          : ['guardhouse', 'nest']
        : [];
  return wanted.length > 0 ? (wanted.find(fits) ?? 'deck') : null;
}

/** What the arrow points at, `data-teach` of something in the interface: the first of them that is there. */
export function targetsOf(id: StepId, hud: Hud, { placing }: Busy, asks: BuildingKind | null): readonly string[] {
  if (asks) return placing ? ['balance'] : [`card-${asks}`, WATCHES.has(asks) ? 'group-fight' : 'group-live', 'build'];
  switch (id) {
    case 'gather':
      return [`site-${gatherable(hud)?.id}`];
    case 'people':
      return [`site-${camp(hud)?.id}`];
    case 'rest':
      return ['pace-rest'];
    case 'on':
      return ['pace-steady'];
    case 'beast':
      return ['scratch'];
    default:
      return [];
  }
}

export const STEP_ICONS: Readonly<Record<StepId, IconName>> = {
  gather: 'gatherer',
  rest: 'rest',
  on: 'frost',
  tent: 'bed',
  beast: 'mood',
  people: 'people',
  watch: 'guard',
  end: 'goal',
};

const learn = (ids: readonly StepId[]): void =>
  learnedSteps.update((known) => {
    const fresh = ids.filter((id) => !known.includes(id));
    return fresh.length > 0 ? [...known, ...fresh] : known;
  });
/** Whoever knows the way needs none of them, on no other journey either. */
export const learnAll = (): void => learn(STEPS);

/** So long it is still said that something has been done, before the next step comes. */
const PRAISE_MS = 2_400;

export interface Told {
  readonly id: StepId;
  /** It has just been done. */
  readonly done: boolean;
  /** The building it asks for, see `asksFor`. */
  readonly asks: BuildingKind | null;
}

const hasRoom = (session: GameSession) => (kind: BuildingKind) =>
  session.placement(kind).spots.some(({ blocked }) => blocked === null);

/** What is told right now, and an eye on everything that is done meanwhile. */
export function useStep(session: GameSession, busy: Busy): Told | null {
  const known = useReadable(learnedSteps);
  const seen = useSelect(session.hud, (hud) => doneOf(hud, known));
  useEffect(() => learn(seen), [seen]);
  useEffect(() => session.onEvents((events) => learn(events.flatMap((event) => toldBy(event) ?? []))), [session]);
  const step = useSelect(session.hud, (hud) => stepOf(hud, busy, known));
  const [praised, praise] = useState<StepId | null>(null);
  const before = useRef(step);
  useEffect(() => {
    const last = before.current;
    before.current = step;
    // Learned a moment ago, in the effect above.
    const now = learnedSteps.get();
    // Whoever has put all of them away wants no praise.
    if (last !== null && last !== step && now.includes(last) && now.length < STEPS.length) praise(last);
  }, [step]);
  useEffect(() => {
    if (praised === null) return;
    const timer = setTimeout(() => praise(null), PRAISE_MS);
    return () => clearTimeout(timer);
  }, [praised]);
  const asks = useSelect(session.hud, (hud) => step && asksFor(step, hud, hasRoom(session)));
  return useMemo(() => {
    const id = praised ?? step;
    return id && { id, done: praised !== null, asks };
  }, [praised, step, asks]);
}
