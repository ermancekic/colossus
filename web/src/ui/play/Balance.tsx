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

/** Balance and load, now and, while placing or improving, how they would be then. `small`: next to the blows. */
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
  if (small) {
    return (
      <div
        className="gauge small"
        tabIndex={0}
        role="img"
        aria-label={`${t.load.balance}: ${leanText(lean)}`}
        data-tip={`${t.load.balance}: ${leanText(lean)}\n${t.load.load}: ${t.format.percent(load)}${tiring}`}
      >
        <span className="beam">
          <Sprite spec={ui.scale} />
          <Sprite spec={ui.scalePin} className="pin" style={pin(lean)} />
        </span>
        <span className={leaning ? 'lean lacking' : 'lean'}>{leanText(lean)}</span>
        <span className={overloaded ? 'change lacking' : tiring ? 'change costly' : 'change'}>
          <Icon name={overloaded ? 'warning' : 'weight'} />
          {t.format.percent(load)}
        </span>
      </div>
    );
  }
  return (
    <div className="balance" data-teach="balance">
      <div
        className="gauge"
        data-tip={`${t.load.balance}\n${t.load.about}`}
        tabIndex={0}
        role="img"
        aria-label={`${t.load.balance}: ${leanText(lean)}`}
      >
        <span className="beam">
          <Sprite spec={ui.scale} />
          <Sprite spec={ui.scalePin} className={then ? 'pin faint' : 'pin'} style={pin(lean)} />
          {then && <Sprite spec={ui.scalePin} className="pin" style={pin(then.lean)} />}
        </span>
        <Change name={t.load.balance} now={leanText(lean)} then={then && leanText(then.lean)} warn={leaning} />
      </div>
      <div
        className="gauge narrow"
        data-tip={`${t.load.load}\n${t.load.weight(weight, comfort)}${tiring}${weak}`}
        tabIndex={0}
        role="img"
        aria-label={`${t.load.load}: ${t.format.percent(load)}`}
      >
        <span className="load">
          <Icon name="weight" />
          <Bar
            value={ofUsual(load)}
            next={then ? ofUsual(then.load) : undefined}
            lost={weakness}
            tone={toneOfLoad(load, tires)}
            label={t.load.load}
            text={t.format.percent(load)}
          />
        </span>
        <Change
          name={t.load.load}
          now={t.format.percent(load)}
          then={then && t.format.percent(then.load)}
          warn={overloaded}
        />
      </div>
    </div>
  );
}

interface ChangeProps {
  name: string;
  now: string;
  /** Takes the place of the name while something is being placed or improved. */
  then: string | null;
  warn: boolean;
}

function Change({ name, now, then, warn }: ChangeProps) {
  return (
    <span className="change">
      {warn && <Icon name="warning" />}
      {then === null && <span className="soft">{name}</span>}
      <span className={then === null ? '' : 'faint'}>{now}</span>
      {then !== null && (
        <>
          {' → '}
          <strong>{then}</strong>
        </>
      )}
    </span>
  );
}
