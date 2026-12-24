import { ui } from '../../assets/manifest';
import { useTexts } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Sprite } from '../parts/Sprite';

/** The last seconds before the beast shakes: what happens, how long is left and what helps. */
export function Bristling() {
  const t = useTexts();
  const { session, act } = useGame();
  const now = useHud(({ beast }) =>
    beast.motion === 'bristling'
      ? {
          left: beast.motion_left,
          bracing: beast.bracing,
          anger: beast.anger,
          petWait: beast.pet_wait,
          feedWait: beast.feed_wait,
        }
      : null,
  );
  if (!now) return null;
  // Scratching works faster; while it has to wait, feeding calms too.
  const feeding = now.petWait > 0 && now.feedWait === 0;
  return (
    <section className="cloth-panel bristling" role="alert">
      <Sprite spec={ui.portrait} tag="angry" />
      <div>
        <strong className="big">{t.bristling.title(session.beastName)}</strong>
        <span className="anger">
          {t.beast.anger}
          <Bar value={now.anger} tone="poor" label={t.beast.anger} text={t.format.percent(now.anger)} />
          <strong>{t.bristling.left(t.format.duration(now.left))}</strong>
        </span>
        <div className="row">
          <Button
            icon={feeding ? 'feed' : 'scratch'}
            off={now.petWait > 0 && now.feedWait > 0}
            tip={t.bristling.calmAbout}
            onClick={() => act({ do: feeding ? 'feed' : 'pet' })}
          >
            {`${feeding ? t.beast.feed : t.beast.pet} (${feeding ? 'F' : 'K'})`}
          </Button>
          <Button
            icon="brace"
            aria-pressed={now.bracing}
            off={now.bracing}
            tip={t.beast.braceAbout}
            onClick={() => act({ do: 'brace', on: true })}
          >
            {now.bracing ? t.bristling.holding : `${t.bristling.hold} (G)`}
          </Button>
        </div>
      </div>
    </section>
  );
}
