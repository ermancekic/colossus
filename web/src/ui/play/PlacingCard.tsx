import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import type { Placing } from '../../game/view-state';
import type { Placement } from '../../generated/types';
import { sounds } from '../../sound';
import { useGame, useHud } from '../game';
import { useReadable, useWindowEvent } from '../hooks';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Sprite';
import { usePlacement } from './Balance';
import { usePanelFocus } from './focus';
import { coverOf, NOTABLE_TOLL } from './tables';

/** What is being placed and whether it fits where the mouse is. Sits right above the balance it changes. */
export function PlacingCard() {
  const { session, view, act } = useGame();
  const placing = useReadable(view.placing);
  const answer = usePlacement();
  const card = usePanelFocus<HTMLElement>();
  const [byKeys, setByKeys] = useState(false);

  useWindowEvent('keydown', (event) => {
    // Somebody who picked the card with the mouse has no button in focus.
    if (event.key === 'Enter' && !(event.target instanceof HTMLButtonElement)) return place();
    const step = STEPS[event.key];
    if (!step || !placing || !answer) return;
    event.preventDefault();
    setByKeys(true);
    view.placing.set(moved(placing, answer.placement, step));
  });
  useWindowEvent('pointermove', () => setByKeys(false));
  useEffect(() => () => setByKeys(false), []);

  // It goes from peg to peg, and that can be felt.
  const at = answer?.spot && `${answer.spot.col} ${answer.spot.level}`;
  useEffect(() => {
    if (at) sounds.play('ui/peg');
  }, [at]);

  function place(): void {
    if (!placing || !answer?.spot) return;
    const { kind, moving } = placing;
    const { col, level } = answer.spot;
    const done = act(
      moving === undefined ? { do: 'build', kind, col, level } : { do: 'move', building: moving, col, level },
    );
    if (done) view.placing.set(null);
  }

  const now = useHud(({ load }) => load.tires);
  if (!placing || !answer) return null;
  const { spot, placement } = answer;
  const moving = placing.moving === undefined ? null : session.building(placing.moving);
  const name = t.called({ kind: placing.kind, name: moving?.name ?? null });
  const { width, ground_only } = session.catalog.buildings.find(({ kind }) => kind === placing.kind)!;
  const verdict = () => {
    if (placement.spots.every((other) => other.blocked)) {
      return `${t.build.noRoom(width, ground_only)} ${t.build.makeRoom(ground_only)}`;
    }
    if (!spot) return t.build.choose;
    if (spot.blocked) {
      return placing.kind === 'altar' && spot.blocked.why === 'ground_only' ? t.build.onHide : t.rejects(spot.blocked);
    }
    return [
      t.build.fits,
      ...spot.bonds.map(({ bond, with: id }) => {
        const other = session.building(id);
        return other && t.build.beside(bond, other);
      }),
      spot.reach && t.build.covers(coverOf(spot.reach, session.catalog)),
      spot.reach && placement.weak_spots.length > 0 && t.build.hooks,
      spot.tires >= now + NOTABLE_TOLL && t.build.tires(spot.tires, now),
    ]
      .filter(Boolean)
      .join(' ');
  };
  return (
    <>
      {/* Lies over the world, so that a resting mouse does not pull the building back. */}
      {byKeys && <div className="shield" />}
      <section className="panel placing" ref={card} aria-label={name}>
        <strong>{name}</strong>
        <span className={spot?.blocked ? 'verdict lacking' : 'verdict'} aria-live="polite">
          {spot && <Icon name={spot.blocked ? 'warning' : 'check'} />}
          {verdict()}
        </span>
        <Button
          icon={placing.moving === undefined ? 'build' : 'move'}
          data-first
          off={!spot || spot.blocked !== null}
          tip={`${placing.moving === undefined ? t.build.place : t.build.placeMoved}\n${t.build.keys}`}
          onClick={place}
        />
        <Button icon="close" tip={`${t.build.cancel} (Esc)`} onClick={() => view.placing.set(null)} />
      </section>
    </>
  );
}

const STEPS: Partial<Record<string, readonly [number, number]>> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/** The next spot in this direction. The first key press picks the free spot closest to the middle. */
function moved(placing: Placing, { spots }: Placement, [dx, dy]: readonly [number, number]): Placing {
  const inside = spots.filter((spot) => spot.blocked?.why !== 'out_of_bounds');
  const columns = inside.filter((spot) => spot.level === 0).map((spot) => spot.col);
  const last = Math.max(...columns);
  const middle = last / 2;
  if (placing.col === null) {
    const free = inside
      .filter((spot) => !spot.blocked)
      .sort((a, b) => Math.abs(a.col - middle) - Math.abs(b.col - middle));
    return { ...placing, col: free[0]?.col ?? Math.round(middle), level: free[0]?.level ?? 0 };
  }
  const col = Math.min(last, Math.max(0, placing.col + dx));
  const level = placing.level + dy;
  return { ...placing, col, level: inside.some((spot) => spot.level === level) ? level : placing.level };
}
