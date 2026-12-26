import { red, ui } from '../../assets/manifest';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Sprite } from '../parts/Sprite';

/** The last seconds before the beast shakes: what happens, how long is left and what helps. */
export function Bristling() {
  const { session, act } = useGame();
  const now = useHud(({ beast }) =>
    beast.motion === 'bristling'
      ? {
          left: beast.motion_left,
          bracing: beast.bracing,
          anger: beast.anger,
          petWait: beast.pet_wait,
          feedWait: beast.feed_wait,
          stage: beast.stage,
        }
      : null,
  );
  if (!now) return null;
  // Scratching works faster; while it has to wait, feeding calms too.
  const feeding = now.petWait > 0 && now.feedWait === 0;
  return (
    <section className="cloth-panel threat" role="alert">
      <Sprite spec={now.stage >= 2 ? red.portrait : ui.portrait} tag="angry" className="face" />
      <div>
        <strong className="big">{t.bristling.title(session.beastName)}</strong>
        <div className="deed-row">
          <span className="anger">
            <span className="spare">{t.beast.anger}</span>
            <Bar value={now.anger} tone="poor" label={t.beast.anger} text={t.format.percent(now.anger)} />
            <strong>{t.format.span(now.left)}</strong>
          </span>
          <Button
            icon={feeding ? 'feed' : 'scratch'}
            off={now.petWait > 0 && now.feedWait > 0}
            tip={t.bristling.calmAbout}
            onClick={() => act({ do: feeding ? 'feed' : 'pet' })}
          >
            {`${feeding ? t.beast.feed : t.beast.pet} (${feeding ? 'F' : 'S'})`}
          </Button>
          <Button
            icon="brace"
            aria-pressed={now.bracing}
            off={now.bracing}
            tip={t.beast.braceAbout}
            onClick={() => act({ do: 'brace', on: true })}
          >
            {now.bracing ? t.bristling.holding : `${t.beast.brace} (X)`}
          </Button>
        </div>
      </div>
    </section>
  );
}
