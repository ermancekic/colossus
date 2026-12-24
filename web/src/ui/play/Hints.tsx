import { useEffect, useState } from 'react';
import type { Hud } from '../../generated/types';
import { useTexts } from '../../i18n';
import { useHud } from '../game';
import { Button } from '../parts/Button';
import { Icon, type IconName } from '../parts/Sprite';
import { seenHints, type HintId } from '../settings';

const alerted = (hud: Hud, code: Hud['alerts'][number]['code']) => hud.alerts.some((alert) => alert.code === code);

/** When each hint is due, the most urgent first. */
const DUE: readonly { id: HintId; icon: IconName; when: (hud: Hud) => boolean }[] = [
  { id: 'behind', icon: 'people', when: (hud) => alerted(hud, 'falling_behind') },
  { id: 'fork', icon: 'fork', when: (hud) => hud.route.fork !== null },
  { id: 'hunger', icon: 'satiety', when: (hud) => alerted(hud, 'beast_hungry') },
  { id: 'tilt', icon: 'weight', when: (hud) => alerted(hud, 'leaning') },
  { id: 'wish', icon: 'mood', when: (hud) => hud.beast.wish !== null },
  { id: 'site', icon: 'goal', when: (hud) => hud.route.sites.some((site) => site.ahead > 0) },
];

/** One short explanation when something happens for the first time. */
export function Hints() {
  const t = useTexts();
  const due = useHud((hud) => DUE.filter((hint) => hint.when(hud)).map((hint) => hint.id));
  const [shown, setShown] = useState<HintId | null>(null);

  useEffect(() => {
    // Once the moment is over, the hint has been there long enough.
    if (shown && !due.includes(shown)) {
      learn(shown);
      setShown(null);
    } else if (!shown) setShown(due.find((id) => !seenHints.get().includes(id)) ?? null);
  }, [due, shown]);

  if (!shown) return null;
  const { title, text } = t.hints[shown];
  return (
    <aside className="cloth-panel hint" role="status">
      <Icon name={DUE.find((hint) => hint.id === shown)!.icon} />
      <p>
        <strong>{title}</strong>
        {text}
      </p>
      <Button
        onClick={() => {
          learn(shown);
          setShown(null);
        }}
      >
        {t.understood}
      </Button>
    </aside>
  );
}

const learn = (id: HintId) => seenHints.update((seen) => (seen.includes(id) ? seen : [...seen, id]));
