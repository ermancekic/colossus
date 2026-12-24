import { useMemo, useState } from 'react';
import { buildings as pictures } from '../../assets/manifest';
import type { BuildingKind, BuildingSpec } from '../../generated/types';
import { GOODS, useTexts, type Goods } from '../../i18n';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import { Icon, Sprite } from '../parts/Sprite';
import { usePanelFocus, walkRow } from './focus';

/** Cards of everything that can be built, and what the card under the mouse does. */
export function BuildBar({ onClose }: { onClose: () => void }) {
  const t = useTexts();
  const { session, view } = useGame();
  const stock = useHud((hud) => hud.stores.amounts);
  // The hearth is there from the start and stays the only one.
  const specs = useMemo(() => session.catalog.buildings.filter((b) => b.kind !== 'hearth'), [session]);
  const [shown, setShown] = useState<BuildingKind>(specs[0]!.kind);
  const spec = specs.find((s) => s.kind === shown)!;
  const missing = missingFor(spec, stock);
  const bar = usePanelFocus<HTMLElement>();
  return (
    <section className="panel build-bar" ref={bar} aria-label={t.build.title}>
      <header>
        <strong>{t.buildings[shown]}</strong>
        <span className="effect">{t.effects[shown](spec)}</span>
        {missing ? (
          <span className="lacking">
            <Icon name="warning" />
            {t.build.missing(t.format.goods(missing, t.goods))}
          </span>
        ) : (
          <span className="soft">{t.build.weighs(spec.weight)}</span>
        )}
        <Button icon="close" className="small" tip={`${t.common.close} (B)`} onClick={onClose} />
      </header>
      <div className="cards" onKeyDown={walkRow}>
        {specs.map((s, i) => {
          const lacks = missingFor(s, stock);
          return (
            <button
              key={s.kind}
              type="button"
              className={lacks ? 'card building off' : 'card building'}
              data-first={i === 0 || undefined}
              aria-disabled={lacks !== null || undefined}
              aria-label={`${t.buildings[s.kind]}. ${t.effects[s.kind](s)} ${t.format.goods(s.cost, t.goods)}. ${t.build.weighs(s.weight)}`}
              onPointerEnter={() => setShown(s.kind)}
              onFocus={() => setShown(s.kind)}
              onClick={() => !lacks && view.placing.set({ kind: s.kind, col: null, level: 0 })}
            >
              <span className="picture">
                <BuildingPicture kind={s.kind} />
              </span>
              <span className="card-name">{t.buildings[s.kind]}</span>
              <Cost cost={s.cost} missing={lacks} />
            </button>
          );
        })}
      </div>
    </section>
  );
}

export function BuildingPicture({ kind }: { kind: BuildingKind }) {
  const spec = pictures[kind];
  return <Sprite spec={spec} tag={'tags' in spec ? Object.keys(spec.tags).at(-1) : undefined} />;
}

function missingFor(spec: BuildingSpec, stock: Goods): Goods | null {
  const missing = spec.cost.map((cost, i) => Math.max(0, cost - stock[i]!)) as Goods;
  return missing.some((amount) => amount > 0) ? missing : null;
}

function Cost({ cost, missing }: { cost: Goods; missing: Goods | null }) {
  const t = useTexts();
  return (
    <span className="cost">
      {GOODS.map(
        (good, i) =>
          cost[i]! > 0 && (
            <span key={good} className={missing?.[i] ? 'lacking' : ''}>
              <Icon name={good} />
              <b>{t.format.number(cost[i]!)}</b>
            </span>
          ),
      )}
    </span>
  );
}
