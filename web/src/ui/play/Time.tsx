import type { Speed } from '../../sim/contract';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Icon, type IconName } from '../parts/Sprite';
import { toggleSound, volumes } from '../settings';
import { hourTip } from './hour';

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

/** The hour as a sign, how fast the time runs, sound and menu. */
export function Time({ onPause, onSpeed, onMenu }: TimeProps) {
  const { session } = useGame();
  const speed = useReadable(session.speed);
  const elapsed = useHud((hud) => t.format.clock(hud.tick));
  const part = useHud(({ sky }) => sky.part);
  const tip = useHud(({ sky }) => hourTip(sky, session.beastName));
  const { on } = useReadable(volumes);
  return (
    <section className="panel time">
      <div className="row">
        <span
          className="hour"
          role="img"
          aria-label={[t.hours.names[part], t.time.elapsed(elapsed)].join(', ')}
          data-tip={[tip, t.time.elapsed(elapsed)].join('\n')}
        >
          {speed === 0 && <strong>{t.time.paused}</strong>}
          <Icon name={part} />
        </span>
        <Button
          icon="pause"
          aria-pressed={speed === 0}
          data-sound=""
          tip={`${t.time.pause} (${t.common.space})`}
          onClick={onPause}
        />
        {SPEEDS.map((entry) => (
          <Button
            key={entry.speed}
            icon={entry.icon}
            aria-pressed={speed === entry.speed}
            tip={`${t.time.speed(entry.speed)} (${entry.speed})`}
            onClick={() => onSpeed(entry.speed)}
          />
        ))}
        <Button
          icon={on ? 'sound' : 'silent'}
          className="apart"
          tip={`${on ? t.time.silence : t.time.sound} (N)`}
          onClick={toggleSound}
        />
        <Button icon="menu" tip={`${t.time.menu} (Esc)`} onClick={onMenu} />
      </div>
    </section>
  );
}
