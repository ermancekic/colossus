import { useEffect } from 'react';
import type { BuildingInfo, Hud, Improvement } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import { learn } from '../settings';
import { Cost } from './BuildBar';
import { NOTABLE_TOLL, specOf } from './tables';
import { isFight } from './War';

/**
 * Makes something better of a building. The price stands on the button, its tip
 * tells what comes of it, and as long as somebody looks at it the balance shows
 * what it will be then, as it does for a building that is being placed.
 */
export function Improve({ info }: { info: BuildingInfo }) {
  const { session, view, act } = useGame();
  const { wood, tires, waits } = useHud((hud) => ({
    wood: hud.deeds.burn.wood,
    tires: hud.load.tires,
    waits: waitsFor(hud),
  }));
  // Once it is paid for the button is gone, and nobody leaves it any more.
  useEffect(() => () => view.improving.set(null), [view]);
  const next = session.improvement(info.id);
  if (!next) return null;
  const look = () => view.improving.set(info.id);
  const away = () => view.improving.set(null);
  const improve = () => {
    learn('improve');
    act({ do: 'improve', building: info.id });
  };

  const { spec, missing, blocked, ticks, spare_wood } = next;
  const { catalog } = session;
  const now = specOf(catalog, info.kind, false);
  const { name, gain, catch: but } = t.improve.better[info.kind]!;
  const inStores = spec.cost.reduce((sum, amount, i) => sum + amount * catalog.goods_weight[i]!, 0);
  const lacks = isShort(next);
  const can = !lacks && !blocked;
  // At first it is less than before, because the goods for it leave the stores.
  const changes = next.tires >= NOTABLE_TOLL && Math.abs(next.tires - tires) >= NOTABLE_TOLL;
  const tip = [
    name,
    `${gain(spec, now)} ${but}`,
    t.improve.weight(spec.weight - now.weight, spec.cost, inStores),
    can && t.improve.takes(ticks === null ? null : t.format.span(ticks), info.kind === 'deck'),
    can && changes && t.build.tires(next.tires, tires),
    can && spare_wood < 0 && t.improve.leaves(wood + spare_wood, wood),
    blocked && t.improve.waits[blocked.why === 'rope_in_use' ? 'rope' : waits],
    lacks && t.build.missing(t.format.goods(missing, t.goods)),
  ];
  return (
    <Button
      icon="build"
      className="improve"
      aria-label={`${t.improve.name}: ${name}`}
      tip={tip.filter(Boolean).join('\n')}
      off={!can}
      onPointerEnter={look}
      onPointerLeave={away}
      onFocus={look}
      onBlur={away}
      onClick={improve}
    >
      <span>{t.improve.name}</span>
      <Cost cost={spec.cost} missing={lacks ? missing : null} />
    </Button>
  );
}

export const isShort = ({ missing }: Improvement): boolean => missing.some((amount) => amount > 0);

/** What a building that could be improved has to wait for. */
function waitsFor(hud: Hud): 'fight' | 'shakes' | 'worn' {
  if (isFight(hud)) return 'fight';
  return hud.beast.motion === 'shaking' ? 'shakes' : 'worn';
}
