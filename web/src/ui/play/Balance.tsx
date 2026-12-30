import { useMemo } from 'react';
import { ui } from '../../assets/manifest';
import type { Placement, Spot } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Bar } from '../parts/Bar';
import { Icon, Sprite } from '../parts/Sprite';
import { isShort } from './Improve';
import { NOTABLE_TOLL, NOTABLE_WEAKNESS, toneOfLoad } from './tables';

/** Way of the pin from the middle to the end of the beam, in art pixels. */
const REACH = 40;

export const leanText = (lean: number): string => {
  const percent = t.format.percent(Math.abs(lean));
  if (Math.abs(lean) < 5) return t.load.even;
  return lean > 0 ? t.load.front(percent) : t.load.back(percent);
};

/** What the simulation says about the building being placed, `null` if none is. */
export function usePlacement(): { placement: Placement; spot: Spot | null } | null {
  const { session, view } = useGame();
  const placing = useReadable(view.placing);
  const hud = useReadable(session.hud);
  const kind = placing?.kind;
  const moving = placing?.moving;
  // Asked again with every new summary: goods arrive, buildings get finished.
  const placement = useMemo(() => (hud && kind ? session.placement(kind, moving) : null), [session, hud, kind, moving]);
  if (!placing || !placement) return null;
  const spot = placement.spots.find((s) => s.col === placing.col && s.level === placing.level) ?? null;
  return { placement, spot };
}

/** How the town would weigh with what is being placed or improved, `null` if nothing is or if it cannot be done. */
function usePreview(): Pick<Spot, 'lean' | 'load'> | null {
  const { session, view } = useGame();
  const spot = usePlacement()?.spot;
  const improving = useReadable(view.improving);
  const hud = useReadable(session.hud);
  const next = useMemo(
    () => (hud && improving !== null ? session.improvement(improving) : null),
    [session, hud, improving],
  );
  if (next && isShort(next)) return null;
  const then = spot ?? next;
  return then && !then.blocked ? then : null;
}

/** Balance and load, now and, while placing or improving, how they would be then. Until then the beam speaks for itself. `small`: next to the blows. */
export function Balance({ small = false }: { small?: boolean }) {
  const { lean, load, weight, comfort, weakness, tires, leaning, overloaded } = useHud((hud) => ({
    lean: hud.load.lean,
    load: Math.round((hud.load.weight * 1000) / Math.max(1, hud.load.comfort)),
    weight: hud.load.weight,
    comfort: hud.load.comfort,
    weakness: hud.load.weakness,
    tires: hud.load.tires,
    leaning: hud.alerts.some((a) => a.code === 'leaning'),
    overloaded: hud.alerts.some((a) => a.code === 'overloaded'),
  }));
  const { session } = useGame();
  /** The bar is as long as what it carries when it is well. A weak beast loses the end of it. */
  const ofUsual = (permille: number) => (permille * (1000 - weakness)) / 1000;
  const weak = weakness >= NOTABLE_WEAKNESS ? `\n${t.load.weak(session.beastName, comfort, weakness)}` : '';
  const tiring = tires >= NOTABLE_TOLL ? `\n${t.load.tires(tires)}` : '';
  const then = usePreview();
  const pin = (value: number) => ({ left: 48 + Math.round((value / 1000) * REACH) });
  const leans = `${t.load.balance}: ${leanText(lean)}`;
  const carries = `${t.load.load}: ${t.format.percent(load)}`;
  const tone = overloaded ? 'lacking' : tiring ? 'costly' : undefined;
  if (small)
    return (
      <div
        className="gauge small"
        tabIndex={0}
        role="img"
        aria-label={leans}
        data-tip={`${leans}\n${carries}${tiring}`}
      >
        <span className="beam">
          <Sprite spec={ui.scale} />
          <Sprite spec={ui.scalePin} className="pin" style={pin(lean)} />
        </span>
        {leaning && <span className="lean lacking">{leanText(lean)}</span>}
        <span className="load">
          <Icon name={overloaded ? 'warning' : 'weight'} />
          <b className={tone}>{t.format.percent(load)}</b>
        </span>
      </div>
    );
  return (
    <div className="balance" data-teach="balance">
      <div className="gauge" data-tip={`${leans}\n${t.load.about}`} tabIndex={0} role="img" aria-label={leans}>
        <span className="beam">
          <Sprite spec={ui.scale} />
          <Sprite spec={ui.scalePin} className={then ? 'pin faint' : 'pin'} style={pin(lean)} />
          {then && <Sprite spec={ui.scalePin} className="pin" style={pin(then.lean)} />}
        </span>
        {then && <Change now={leanText(lean)} then={leanText(then.lean)} />}
      </div>
      <div
        className="gauge narrow"
        data-tip={`${carries}\n${t.load.weight(weight, comfort)}${tiring}${weak}`}
        tabIndex={0}
        role="img"
        aria-label={carries}
      >
        <span className="load">
          <Icon name={overloaded ? 'warning' : 'weight'} />
          <Bar
            value={ofUsual(load)}
            next={then ? ofUsual(then.load) : undefined}
            lost={weakness}
            tone={toneOfLoad(load, tires)}
            label={t.load.load}
            text={t.format.percent(load)}
          />
          {!then && <b className={tone}>{t.format.percent(load)}</b>}
        </span>
        {then && <Change now={t.format.percent(load)} then={t.format.percent(then.load)} />}
      </div>
    </div>
  );
}

/** While something is being placed or improved: how it is, and how it would be. */
const Change = ({ now, then }: { now: string; then: string }) => (
  <span className="change">
    <span className="faint">{now}</span>
    {' → '}
    <strong>{then}</strong>
  </span>
);
