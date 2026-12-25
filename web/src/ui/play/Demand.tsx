import { red } from '../../assets/manifest';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Sprite } from '../parts/Sprite';
import { altarOf } from './Deeds';

/** The Red Colossus wants a life: how long it waits, and who is on the way. */
export function Demand() {
  const { session, askForLife } = useGame();
  const now = useHud(({ beast, deeds }) => ({
    left: Math.ceil((beast.demand ?? 0) / 5) * 5,
    altar: altarOf(session, deeds),
    wait: Math.ceil(deeds.offer_wait / 10) * 10,
    offering: deeds.offering?.name ?? null,
    stage: beast.stage,
  }));
  return (
    <section className="cloth-panel urgent" role="alert">
      <Sprite spec={red.portrait} tag="angry" className="face" />
      <div>
        <strong className="big">{t.demand.title(session.beastName)}</strong>
        {now.offering === null ? (
          <div className="deed-row">
            <span className="anger">
              <span className="spare">{t.demand.until}</span>
              <Bar
                value={(now.left * 1000) / session.catalog.deeds.demand_ticks}
                tone="poor"
                label={t.demand.until}
                text={t.format.span(now.left)}
              />
              <strong>{t.format.span(now.left)}</strong>
            </span>
            {now.altar === 'works' && (
              <Button
                icon="offer"
                className="danger"
                off={now.wait > 0}
                tip={now.wait > 0 ? t.beast.waits(t.format.duration(now.wait)) : undefined}
                onClick={askForLife}
              >
                {t.deeds.offer}
              </Button>
            )}
          </div>
        ) : (
          <p>{t.demand.onTheWay(now.offering)}</p>
        )}
        {now.altar === 'gone' && <p>{t.demand.altarGone(now.stage)}</p>}
        {now.altar === 'broken' && <p>{t.demand.altarBroken}</p>}
      </div>
    </section>
  );
}
