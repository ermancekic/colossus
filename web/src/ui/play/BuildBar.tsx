import { useMemo, useState } from 'react';
import { artOf } from '../../assets/manifest';
import { BUILDING_KIND, type BuildingKind, type BuildingSpec } from '../../generated/types';
import { GOODS, t, type Goods } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable, useUnfolding } from '../hooks';
import { Button } from '../parts/Button';
import { Icon, Sprite } from '../parts/Sprite';
import { layout } from '../scale';
import { walkButtons } from '../parts/walk';
import { usePanelFocus } from './focus';
import { BUILDING_ICONS, buildingKinds, coverOf, neighboursOf } from './tables';

type Group = 'live' | 'fight';
/** What a town needs, and what keeps it alive when somebody comes for it. */
const GROUPS: Record<BuildingKind, Group> = {
  hearth: 'live',
  tent: 'live',
  house: 'live',
  store: 'live',
  lift: 'live',
  garden: 'live',
  kitchen: 'live',
  lodge: 'live',
  drum: 'live',
  lookout: 'live',
  deck: 'live',
  altar: 'live',
  guardhouse: 'fight',
  nest: 'fight',
  ballista: 'fight',
  kettle: 'fight',
};

/** From this width on, the words have a place beside the cards, below it above them. In art pixels. */
const ROOM_BESIDE = 930;

/** Cards of everything that can be built, and what the card under the mouse does. */
export function BuildBar({ onClose }: { onClose: () => void }) {
  const { session } = useGame();
  useUnfolding();
  const beside = useReadable(layout).width >= ROOM_BESIDE;
  const stock = useHud((hud) => hud.stores.amounts);
  const prices = useHud((hud) => hud.prices);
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
  const missing = missingFor(prices[BUILDING_KIND.indexOf(shown)]!, stock);
  const { covers, room } = useMemo(() => {
    void serial;
    const { spots } = session.placement(shown);
    // From the middle, where it is best.
    const { reach } = spots[Math.floor((session.catalog.columns - spec.width) / 2)]!;
    return { covers: reach && coverOf(reach, session.catalog), room: spots.some((spot) => !spot.blocked) };
  }, [session, shown, spec, serial]);
  const bar = usePanelFocus<HTMLElement>();
  const cards = specs.filter(({ kind }) => kind !== 'altar' && GROUPS[kind] === group);
  // It keeps its place once it stands, or all the others would move under the hand.
  const altar = session.catalog.buildings.find(({ kind }) => kind === 'altar')!;
  const stands = !specs.includes(altar);
  const open = (next: Group) => {
    setGroup(next);
    setShown(specs.find(({ kind }) => GROUPS[kind] === next)!.kind);
  };
  return (
    <section
      className={beside ? 'panel build-bar beside' : 'panel build-bar'}
      ref={bar}
      tabIndex={-1}
      aria-label={t.build.title}
    >
      <div className="groups">
        {(['live', 'fight'] as const).map((name) => (
          <Button
            key={name}
            className="small"
            data-teach={`group-${name}`}
            aria-pressed={group === name}
            onClick={() => open(name)}
          >
            {t.build.groups[name]}
          </Button>
        ))}
      </div>
      <div className={`cards ${group}`} onKeyDown={walkButtons}>
        {cards.map((s, i) => (
          <Card
            key={s.kind}
            spec={s}
            cost={prices[BUILDING_KIND.indexOf(s.kind)]!}
            stock={stock}
            first={i === 0}
            onShow={setShown}
          />
        ))}
        <Card
          spec={altar}
          cost={prices[BUILDING_KIND.indexOf('altar')]!}
          stock={stock}
          stands={stands}
          onShow={setShown}
        />
      </div>
      <div className="about">
        <p className="name">
          <strong>{t.buildings[shown]}</strong>
          <span className="soft" data-tip={t.build.weighs(spec.weight)}>
            <Icon name="weight" />
            {t.format.number(spec.weight)}
          </span>
          <span className="soft" data-tip={t.build.places(spec.width)}>
            <Icon name="length" />
            {t.format.number(spec.width)}
          </span>
        </p>
        <p className="effect">{t.effects[shown](spec)}</p>
        {covers !== null && <p className="covers">{t.build.covers(covers)}</p>}
        <Friends kind={shown} />
        {shown === 'altar' && stands ? (
          <p className="soft">{t.building.stands}</p>
        ) : (
          (missing || !room) && (
            <p className="lacking">
              <Icon name="warning" />
              <span>
                {missing
                  ? t.build.missing(t.format.goods(missing, t.goods))
                  : t.build.noRoom(spec.width, spec.ground_only)}
              </span>
            </p>
          )
        )}
      </div>
      <Button icon="close" className="small corner" tip={`${t.common.close} (B)`} onClick={onClose} />
    </section>
  );
}

/** By their signs: beside whom it should stand, and whom it is made for. */
function Friends({ kind }: { kind: BuildingKind }) {
  const { session } = useGame();
  const friends = neighboursOf(session.catalog, kind);
  const foes = session.catalog.counters.filter(({ by }) => by.includes(kind));
  if (friends.length + foes.length === 0) return null;
  return (
    <p className="friends">
      {friends.length > 0 && <Icon name="health" />}
      {friends.map(({ bond, other }) => {
        const words = t.build.beside(bond, { kind: other, name: null });
        return (
          <span key={`${bond} ${other}`} role="img" aria-label={words} data-tip={`${t.build.neighbours}\n${words}`}>
            <Icon name={BUILDING_ICONS[other]} />
          </span>
        );
      })}
      {foes.length > 0 && <Icon name="arms" />}
      {foes.map(({ foe }) => (
        <span
          key={foe}
          role="img"
          aria-label={t.build.stops(foe)}
          data-tip={`${t.build.stops(foe)}\n${t.war.about[foe]}`}
        >
          <Icon name={foe} />
        </span>
      ))}
    </p>
  );
}

interface CardProps {
  spec: BuildingSpec;
  /** What it costs today. */
  cost: Goods;
  stock: Goods;
  first?: boolean;
  /** There is only one of it, and it is there. */
  stands?: boolean;
  onShow: (kind: BuildingKind) => void;
}

function Card({ spec, cost, stock, first, stands, onShow }: CardProps) {
  const { view } = useGame();
  const { kind } = spec;
  const lacks = stands ? null : missingFor(cost, stock);
  const off = lacks !== null || stands;
  return (
    <button
      type="button"
      className={`card building ${kind} ${off ? 'off' : ''}`}
      data-first={first || undefined}
      data-teach={`card-${kind}`}
      aria-disabled={off || undefined}
      aria-label={`${t.buildings[kind]}. ${t.effects[kind](spec)} ${t.format.goods(cost, t.goods)}. ${t.build.weighs(spec.weight)}`}
      onPointerEnter={() => onShow(kind)}
      onFocus={() => onShow(kind)}
      onClick={() => !off && view.placing.set({ kind, col: null, level: 0 })}
    >
      <span className="picture">
        <BuildingPicture kind={kind} />
      </span>
      <span className="card-name">
        <span>{t.buildings[kind]}</span>
        {GROUPS[kind] === 'fight' && <span className="soft">{t.build.crew(spec.slots, spec.job!)}</span>}
      </span>
      <Cost cost={cost} missing={lacks} />
    </button>
  );
}

export function BuildingPicture({ kind, grade = 0 }: { kind: BuildingKind; grade?: number }) {
  // The altar burns quietly, even on its card.
  const spec = artOf(kind, grade);
  if (kind === 'altar') return <Sprite spec={spec} tag="idle" round={1200} />;
  // Fully grown, filled or alight. Weapons rest.
  const tags = spec.tags && Object.keys(spec.tags);
  return <Sprite spec={spec} tag={GROUPS[kind] === 'fight' ? tags?.[0] : tags?.at(-1)} />;
}

function missingFor(price: Goods, stock: Goods): Goods | null {
  const missing = price.map((cost, i) => Math.max(0, cost - stock[i]!)) as Goods;
  return missing.some((amount) => amount > 0) ? missing : null;
}

export function Cost({ cost, missing }: { cost: Goods; missing: Goods | null }) {
  return (
    <span className={cost.filter(Boolean).length > 2 ? 'cost tight' : 'cost'}>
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
