import { useEffect, useState } from 'react';
import type { Event, Hud } from '../../generated/types';
import { afterRunning } from '../../game/countdown';
import { GOODS, t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import type { ViewState } from '../../game/view-state';
import { useGame } from '../game';
import { useNews, useReadable, useSelect } from '../hooks';
import { Button } from '../parts/Button';
import { Keyed } from '../parts/Keyed';
import { Icon, type IconName } from '../parts/Sprite';
import { learn, learnedSteps, seenHints, STEPS, type HintId } from '../settings';
import { inDanger } from './danger';
import { comeAtNight, isHot } from './dunes';
import { isWading } from './tide';
import { isCalled } from './wood';
import { isExposed } from './worries';

/** There is a lookout, but nobody is on it. */
export const isDeserted = ({ jobs }: Hud['people']): boolean =>
  jobs.some(({ job, slots, filled }) => job === 'scout' && slots > 0 && filled === 0);

/** Those about the fork and about looking around stand on the cards of a fork and of an attack. */
export type CardHint = Exclude<HintId, 'fork' | 'look'>;
const alerted = (hud: Hud, code: Hud['alerts'][number]['code']) => hud.alerts.some((alert) => alert.code === code);
/** Well before the warning, while there is still something light enough to move. Permille. */
const TILTED = 100;
/** So much less than usual that it can be felt. Permille. */
const WEAK = 80;

const [WOOD, STONE, FOOD] = (['wood', 'stone', 'food'] as const).map((good) => GOODS.indexOf(good)) as [
  number,
  number,
  number,
];
/** Wood beyond what the next fire on the road takes: any Tent or House can be improved, and that fire is still paid for. */
const SPARE = 16;
/** No room for another bed, but wood that lies about. */
const isCrowded = ({ people, stores, deeds }: Hud) =>
  people.next_bed === 'improve' && stores.amounts[WOOD]! - deeds.burn.wood >= SPARE;

/** Ticks the Frost needs to reach the tail: closer than the first nobody reads any more, and below the second it is time to hear of the fire. */
const TOO_LATE = 450;
const CHASED = 750;
/** Every rest has to be paid for from now on, in ticks as well. */
const CLOSE = 950;
/** Permille by which it tires faster, and stones, from which on some of these had better stay behind. */
const TIRING = 250;
const HEAVY = 14;
/** Food for once. */
const PORTION = 6;

/** Ticks of the evening in which the night comes near, and there is still time to read of it. */
const DUSK = 250;
const isDusk = ({ sky }: Hud) => sky.part === 'evening' && sky.left <= DUSK;
/** So close it is time to know who lies in a shade, in units. It is known from a little further away. */
const SHADE_AHEAD = 600;

/** Whoever has the watchman or his city awake has enough to learn. */
const isQuiet = ({ land }: Hud) => !land?.awake && land?.ringer?.state !== 'active';

interface Due {
  readonly icon: IconName;
  readonly when: (hud: Hud, building: boolean) => boolean;
}

/** When each hint is due, the most urgent first. */
const DUE: Record<CardHint, Due> = {
  behind: { icon: 'people', when: (hud) => alerted(hud, 'falling_behind') },
  worn: { icon: 'stamina', when: ({ beast }) => beast.motion === 'exhausted' },
  walker: { icon: 'hushed', when: ({ land }) => !!land?.walker },
  // Not where nobody else gets up anyway.
  hush: { icon: 'hushed', when: (hud) => alerted(hud, 'stirring') && !hud.land?.awake && !hud.land?.lull },
  // Before anybody stands beside them, and before the sun has done any harm.
  shade: {
    icon: 'dry',
    when: ({ route }) => route.marks.some(({ ahead, sleepers }) => ahead > 0 && ahead < SHADE_AHEAD && !!sleepers),
  },
  heat: {
    icon: 'heat',
    when: (hud) => isHot(hud) && !hud.land?.awake && hud.land?.light === 0 && hud.land.out === null,
  },
  dunes: {
    icon: 'night',
    when: (hud) => isDusk(hud) && comeAtNight(hud),
  },
  storm: {
    icon: 'storm',
    when: (hud) => hud.sky.weather?.kind === 'storm' && isExposed(hud),
  },
  burn: { icon: 'burn_road', when: ({ frost, deeds }) => frost.lead < CHASED && deeds.burn.blocked === null },
  // What it means comes first, but what helps is worth more once there is little time.
  close: { icon: 'frost', when: ({ frost }) => frost.lead < CLOSE },
  night: {
    icon: 'night',
    when: (hud) => isDusk(hud) && isQuiet(hud) && !comeAtNight(hud),
  },
  bloom: { icon: 'bloom', when: ({ land }) => land?.gauge === 'bloom' && !land.over && land.value > 0 && !land.awake },
  // Early enough to do something about it.
  deep: { icon: 'draft', when: (hud) => alerted(hud, 'deep') && !hud.land?.awake },
  heron: { icon: 'heron', when: ({ war }) => war.here.some(({ kind }) => kind === 'heron' || kind === 'old_heron') },
  // At the edge there is something else to do.
  caps: { icon: 'fungal', when: ({ land }) => (land?.caps?.ripe ?? 0) > 0 && !land?.edge },
  fever: { icon: 'ill', when: ({ fever }) => fever !== null && fever.ill > 0 },
  // Of no use to anybody who has nothing to feed it with.
  hunger: {
    icon: 'satiety',
    when: (hud) => alerted(hud, 'beast_hungry') && hud.stores.amounts[FOOD]! >= PORTION,
  },
  ear: { icon: 'stir', when: ({ land }) => land?.gauge === 'stir' && !land.awake && !land.over },
  herbs: { icon: 'herbs', when: ({ war }) => war.wounded > 0 },
  row: { icon: 'build', when: (_, building) => building },
  tilt: { icon: 'weight', when: ({ load }) => Math.abs(load.lean) >= TILTED },
  improve: { icon: 'bed', when: isCrowded },
  hands: { icon: 'people', when: (hud) => (alerted(hud, 'no_builders') || alerted(hud, 'idle')) && !inDanger(hud) },
  lookout: { icon: 'scout', when: ({ people }) => isDeserted(people) },
  weak: { icon: 'weight', when: ({ load }) => load.weakness >= WEAK },
  laden: { icon: 'weight', when: ({ load, stores }) => load.tires >= TIRING && stores.amounts[STONE]! >= HEAVY },
  mirage: { icon: 'heat', when: ({ route }) => route.sites.some(({ mirage }) => mirage) },
  wish: { icon: 'mood', when: (hud) => hud.beast.wish !== null },
  site: {
    icon: 'gatherer',
    when: ({ route }) => route.sites.some((site) => site.ahead > 0) && !route.sites.some((site) => site.marked),
  },
};
const HINTS = Object.keys(DUE) as CardHint[];

/** The first steps speak of these themselves, and nobody learns two things at once. */
const COVERED: ReadonlySet<CardHint> = new Set<CardHint>(['site', 'row', 'tilt', 'improve', 'wish', 'lookout']);

/** The most urgent one that has not been read yet. `beginner`: somebody still takes the first steps. */
export const dueHint = (hud: Hud, building: boolean, seen: readonly HintId[], beginner = false): CardHint | null =>
  hud.frost.lead < TOO_LATE || isCalled(hud) || isWading(hud)
    ? null
    : (HINTS.find((id) => !seen.includes(id) && !(beginner && COVERED.has(id)) && DUE[id].when(hud, building)) ?? null);

/** Whoever has not read these gets somebody out of bed, or out of the sand. So the fork waits for them, until they could be read. */
const LESSONS: ReadonlySet<CardHint> = new Set<CardHint>(['ear', 'hush', 'walker', 'heat', 'shade']);
/** What nobody has to be told any more once the city has gone back to bed, or the light has turned somebody to dust. */
const UNDERSTOOD: Partial<Record<Event['ev'], readonly CardHint[]>> = {
  hushed_lose_us: ['ear', 'hush'],
  dry_crumbles: ['shade'],
};
export const isLesson = (id: CardHint): boolean => LESSONS.has(id);
const LESSON_MS = 8_000;

/** The player has just begun to build. */
const BUILDING_MS = 40_000;
/** Whoever has had it before the eyes for this long has read it. */
const READ_MS = 6_000;
/** With this one everything begins: it stays until it is followed or put away. */
const FIRST: HintId = 'site';

/** One short explanation when something happens for the first time. */
export function useHint(session: GameSession, view: ViewState): CardHint | null {
  const seen = useReadable(seenHints);
  const beginner = useReadable(learnedSteps).length < STEPS.length;
  const [building, setBuilding] = useState(false);
  useEffect(
    () =>
      session.onEvents((events) => {
        // Whoever improves something needs no place for it.
        const isNew = (event: Event) => event.ev === 'building_placed' && !session.building(event.id)?.improving;
        if (events.some(isNew)) setBuilding(true);
      }),
    [session],
  );
  // Whoever has got rid of them has found out what helps.
  useEffect(() => session.onEvents((events) => events.forEach(({ ev }) => UNDERSTOOD[ev]?.forEach(learn))), [session]);
  useEffect(
    () => (building ? afterRunning(session, BUILDING_MS, () => setBuilding(false)) : undefined),
    [session, building],
  );
  // Whoever has looked at a place, or sent somebody there, has found out.
  const selection = useReadable(view.selection);
  const opened = selection?.type === 'site';
  const sent = useSelect(session.hud, ({ route }) => route.sites.some((site) => site.marked));
  useEffect(() => {
    if (opened || sent) learn(FIRST);
  }, [opened, sent]);
  const due = useSelect(session.hud, (hud) => dueHint(hud, building, seen, beginner));
  // The button is on the card of the house, where this hint might lie on it.
  const found = selection?.type === 'building' && !!session.building(selection.id)?.improvable;
  useEffect(() => {
    if (due === 'improve' && found) learn(due);
  }, [due, found]);
  return due;
}

/** Once the moment is over, a hint that was there long enough does not come again. */
export function useLearning(id: HintId | null): void {
  const { session } = useGame();
  useEffect(() => {
    if (id === null) return;
    let read = false;
    const stop = afterRunning(session, READ_MS, () => (read = true));
    return () => {
      stop();
      if (read && id !== FIRST) learn(id);
    };
  }, [session, id]);
}

/** `onRead`: it was there for so long that something else may have its place. */
export function Hint({ id, onRead }: { id: CardHint; onRead: (id: CardHint) => void }) {
  const { session } = useGame();
  useLearning(id);
  useNews(id, 'ui/hint');
  useEffect(() => afterRunning(session, LESSON_MS, () => onRead(id)), [session, id, onRead]);
  const { title, text } = t.hints[id];
  return (
    <aside className="cloth-panel hint" role="status">
      <Icon name={DUE[id].icon} className="twice" />
      <p>
        <strong>{title}</strong>
        <Keyed text={text} />
      </p>
      <Button icon="check" tip={t.understood} onClick={() => learn(id)} />
    </aside>
  );
}
