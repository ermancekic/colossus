import { useMemo, useState } from 'react';
import { buildingArt, type SpriteSpec } from '../../assets/manifest';
import type { BuildingKind, BuildingSpec } from '../../generated/types';
import { GOODS, t, type Goods } from '../../i18n';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import { Icon, Sprite } from '../parts/Sprite';
import { usePanelFocus, walkRow } from './focus';
import { buildingKinds } from './tables';

/** What keeps the town alive when somebody comes for it. */
const DEFENSE: ReadonlySet<string> = new Set(['guardhouse', 'nest', 'ballista', 'kettle']);
type Group = 'live' | 'fight';
const groupOf = (kind: BuildingKind): Group => (DEFENSE.has(kind) ? 'fight' : 'live');

/** Cards of everything that can be built, and what the card under the mouse does. */
export function BuildBar({ onClose }: { onClose: () => void }) {
  const { session } = useGame();
  const stock = useHud((hud) => hud.stores.amounts);
  const serial = useHud((hud) => hud.tick);
  // What a town can only have once is not offered again: the hearth, the altar.
  const specs = useMemo(() => {
    void serial;
    const standing = buildingKinds(session);
    return session.catalog.buildings.filter((spec) => !spec.unique || !standing.has(spec.kind));
  }, [session, serial]);
  const [group, setGroup] = useState<Group>('live');
  const [shown, setShown] = useState<BuildingKind>('tent');
  const spec = session.catalog.buildings.find((s) => s.kind === shown)!;
  const missing = missingFor(spec, stock);
  const bar = usePanelFocus<HTMLElement>();
  const cards = specs.filter(({ kind }) => kind !== 'altar' && groupOf(kind) === group);
  const altar = specs.find(({ kind }) => kind === 'altar');
  const open = (next: Group) => {
    setGroup(next);
    setShown(specs.find(({ kind }) => groupOf(kind) === next)!.kind);
  };
  return (
    <section className="panel build-bar" ref={bar} aria-label={t.build.title}>
      <header>
        {specs.some(({ kind }) => DEFENSE.has(kind)) &&
          (['live', 'fight'] as const).map((name) => (
            <Button key={name} className="small" aria-pressed={group === name} onClick={() => open(name)}>
              {t.build.groups[name]}
            </Button>
          ))}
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
        {cards.map((s, i) => (
          <Card key={s.kind} spec={s} stock={stock} first={i === 0} onShow={setShown} />
        ))}
        {altar && <Card spec={altar} stock={stock} onShow={setShown} />}
      </div>
    </section>
  );
}

interface CardProps {
  spec: BuildingSpec;
  stock: Goods;
  first?: boolean;
  onShow: (kind: BuildingKind) => void;
}

function Card({ spec, stock, first, onShow }: CardProps) {
  const { view } = useGame();
  const { kind } = spec;
  const lacks = missingFor(spec, stock);
  return (
    <button
      type="button"
      className={`card building ${kind} ${lacks ? 'off' : ''}`}
      data-first={first || undefined}
      aria-disabled={lacks !== null || undefined}
      aria-label={`${t.buildings[kind]}. ${t.effects[kind](spec)} ${t.format.goods(spec.cost, t.goods)}. ${t.build.weighs(spec.weight)}`}
      onPointerEnter={() => onShow(kind)}
      onFocus={() => onShow(kind)}
      onClick={() => !lacks && view.placing.set({ kind, col: null, level: 0 })}
    >
      <span className="picture">
        <BuildingPicture kind={kind} />
      </span>
      <span className="card-name">{t.buildings[kind]}</span>
      <Cost cost={spec.cost} missing={lacks} />
    </button>
  );
}

export function BuildingPicture({ kind }: { kind: BuildingKind }) {
  // The altar burns quietly, even on its card.
  const spec: SpriteSpec = buildingArt[kind];
  if (kind === 'altar') return <Sprite spec={spec} tag="idle" round={1200} />;
  // Fully grown, filled or alight. Weapons rest.
  const tags = spec.tags && Object.keys(spec.tags);
  return <Sprite spec={spec} tag={DEFENSE.has(kind) ? tags?.[0] : tags?.at(-1)} />;
}

function missingFor(spec: BuildingSpec, stock: Goods): Goods | null {
  const missing = spec.cost.map((cost, i) => Math.max(0, cost - stock[i]!)) as Goods;
  return missing.some((amount) => amount > 0) ? missing : null;
}

function Cost({ cost, missing }: { cost: Goods; missing: Goods | null }) {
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
