import { useEffect, useState } from 'react';
import type { Hud } from '../../generated/types';
import { afterRunning } from '../../game/countdown';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import type { ViewState } from '../../game/view-state';
import { useGame } from '../game';
import { useReadable, useSelect } from '../hooks';
import { Button } from '../parts/Button';
import { Icon, type IconName } from '../parts/Sprite';
import { learn, seenHints, type HintId } from '../settings';

/** There is a lookout, but nobody is on it. */
export const isDeserted = ({ jobs }: Hud['people']): boolean =>
  jobs.some(({ job, slots, filled }) => job === 'scout' && slots > 0 && filled === 0);

/** Those about the fork and about looking around stand on the cards of a fork and of an attack. */
type CardHint = Exclude<HintId, 'fork' | 'look'>;
const alerted = (hud: Hud, code: Hud['alerts'][number]['code']) => hud.alerts.some((alert) => alert.code === code);
/** Well before the warning, while there is still something light enough to move. Permille. */
const TILTED = 100;
/** So much less than usual that it can be felt. Permille. */
const WEAK = 80;

/** Ticks the Frost needs to reach the tail: closer than the first nobody reads any more, and below the second it is time to hear of the fire. */
const TOO_LATE = 450;
const CHASED = 750;

/** When each hint is due, the most urgent first. */
const DUE: readonly { id: CardHint; icon: IconName; when: (hud: Hud, building: boolean) => boolean }[] = [
  { id: 'behind', icon: 'people', when: (hud) => alerted(hud, 'falling_behind') },
  { id: 'burn', icon: 'burn_road', when: ({ frost, deeds }) => frost.lead < CHASED && deeds.burn.blocked === null },
  { id: 'hunger', icon: 'satiety', when: (hud) => alerted(hud, 'beast_hungry') },
  { id: 'herbs', icon: 'herbs', when: ({ war }) => war.wounded > 0 },
  { id: 'row', icon: 'build', when: (_, building) => building },
  { id: 'tilt', icon: 'weight', when: ({ load }) => Math.abs(load.lean) >= TILTED },
  { id: 'lookout', icon: 'scout', when: ({ people }) => isDeserted(people) },
  { id: 'weak', icon: 'weight', when: ({ load }) => load.weakness >= WEAK },
  { id: 'wish', icon: 'mood', when: (hud) => hud.beast.wish !== null },
  {
    id: 'site',
    icon: 'gatherer',
    when: ({ route }) => route.sites.some((site) => site.ahead > 0) && !route.sites.some((site) => site.marked),
  },
];

/** The most urgent one that has not been read yet. */
export const dueHint = (hud: Hud, building: boolean, seen: readonly HintId[]): CardHint | null =>
  hud.frost.lead < TOO_LATE
    ? null
    : (DUE.find(({ id, when }) => !seen.includes(id) && when(hud, building))?.id ?? null);

/** The player has just begun to build. */
const BUILDING_MS = 40_000;
/** Whoever has had it before the eyes for this long has read it. */
const READ_MS = 6_000;
/** With this one everything begins: it stays until it is followed or put away. */
const FIRST: HintId = 'site';

/** One short explanation when something happens for the first time. */
export function useHint(session: GameSession, view: ViewState): CardHint | null {
  const seen = useReadable(seenHints);
  const [building, setBuilding] = useState(false);
  useEffect(
    () => session.onEvents((events) => events.some(({ ev }) => ev === 'building_placed') && setBuilding(true)),
    [session],
  );
  useEffect(
    () => (building ? afterRunning(session, BUILDING_MS, () => setBuilding(false)) : undefined),
    [session, building],
  );
  // Whoever has looked at a place, or sent somebody there, has found out.
  const opened = useReadable(view.selection)?.type === 'site';
  const sent = useSelect(session.hud, ({ route }) => route.sites.some((site) => site.marked));
  useEffect(() => {
    if (opened || sent) learn(FIRST);
  }, [opened, sent]);
  return useSelect(session.hud, (hud) => dueHint(hud, building, seen));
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

export function Hint({ id }: { id: CardHint }) {
  useLearning(id);
  const { title, text } = t.hints[id];
  return (
    <aside className="cloth-panel hint" role="status">
      <Icon name={DUE.find((hint) => hint.id === id)!.icon} />
      <p>
        <strong>{title}</strong>
        {text}
      </p>
      <Button onClick={() => learn(id)}>{t.understood}</Button>
    </aside>
  );
}
