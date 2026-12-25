import type { Speed } from '../../sim/contract';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import type { IconName } from '../parts/Sprite';

const SPEEDS: readonly { speed: Speed; icon: IconName }[] = [
  { speed: 1, icon: 'play' },
  { speed: 2, icon: 'play2' },
  { speed: 3, icon: 'play3' },
];

interface TimeProps {
  onPause: () => void;
  onSpeed: (speed: Speed) => void;
  onMenu: () => void;
}

export function Time({ onPause, onSpeed, onMenu }: TimeProps) {
  const { session } = useGame();
  const speed = useReadable(session.speed);
  const elapsed = useHud((hud) => t.format.clock(hud.tick));
  return (
    <section className="panel time">
      <div className="row">
        <Button icon="pause" aria-pressed={speed === 0} tip={`${t.time.pause} (${t.common.space})`} onClick={onPause} />
        {SPEEDS.map((entry) => (
          <Button
            key={entry.speed}
            icon={entry.icon}
            aria-pressed={speed === entry.speed}
            tip={`${t.time.speed(entry.speed)} (${entry.speed})`}
            onClick={() => onSpeed(entry.speed)}
          />
        ))}
        <Button icon="menu" className="apart" tip={`${t.time.menu} (Esc)`} onClick={onMenu} />
      </div>
      <span className="caption">{speed === 0 ? <strong>{t.time.paused}</strong> : t.time.elapsed(elapsed)}</span>
    </section>
  );
}
