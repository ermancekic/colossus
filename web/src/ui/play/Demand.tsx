import { red } from '../../assets/manifest';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Sprite } from '../parts/Sprite';

/** The Red Colossus wants a life: how long it waits, and who is on the way. */
export function Demand() {
  const { session, askForLife } = useGame();
  const now = useHud(({ beast, deeds }) => ({
    left: Math.ceil((beast.demand ?? 0) / 5) * 5,
    altar: deeds.altar,
    wait: Math.ceil(deeds.offer_wait / 10) * 10,
    offering: deeds.offering?.name ?? null,
  }));
  return (
    <section className="cloth-panel bristling demand" role="alert">
      <Sprite spec={red.portrait} tag="angry" />
      <div>
        <strong className="big">{t.demand.title(session.beastName)}</strong>
        {now.offering === null ? (
          <>
            <span className="anger">
              {t.demand.until}
              <Bar
                value={(now.left * 1000) / session.catalog.deeds.demand_ticks}
                tone="poor"
                label={t.demand.until}
                text={t.format.duration(now.left)}
              />
              <strong>{t.bristling.left(t.format.duration(now.left))}</strong>
            </span>
            <div className="row">
              <Button
                icon="offer"
                className="danger"
                off={!now.altar || now.wait > 0}
                tip={
                  now.altar ? (now.wait > 0 ? t.beast.waits(t.format.duration(now.wait)) : undefined) : t.demand.noAltar
                }
                onClick={askForLife}
              >
                {t.deeds.offer}
              </Button>
            </div>
          </>
        ) : (
          <p>{t.demand.onTheWay(now.offering)}</p>
        )}
      </div>
    </section>
  );
}
