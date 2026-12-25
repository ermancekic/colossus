import { useRef } from 'react';
import type { Command, FoeCount, FoeKind, Hud, RaidHud, WyrmHud } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Icon, type IconName } from '../parts/Sprite';
import { BurnRoad, useBurn } from './BurnRoad';

/** The worst first: it gives the attack its name. */
const MENACE: readonly FoeKind[] = ['wyrm', 'troll', 'cart', 'butcher', 'reaver', 'archer', 'crow', 'hound'];
const byMenace = (foes: readonly FoeCount[]) =>
  [...foes].sort((a, b) => MENACE.indexOf(a.kind) - MENACE.indexOf(b.kind));
export const worstOf = (foes: readonly FoeCount[]): FoeKind => byMenace(foes)[0]!.kind;

/** Who has been announced, but cannot be seen yet: the next attack, or howling hounds. */
export function comingOf({ war, hounds }: Pick<Hud, 'war' | 'hounds'>): RaidHud | null {
  if (war.coming) return war.coming;
  if (hounds.coming === null) return null;
  return { foes: [{ kind: 'hound', count: hounds.count }], ahead: false, scout: false, ticks: hounds.coming };
}

/** How much of a waiting time is left, compared with its longest value since it began. */
function useShare(left: number): number {
  const whole = useRef(0);
  whole.current = left === 0 ? 0 : Math.max(whole.current, left);
  return whole.current === 0 ? 0 : left / whole.current;
}

function Foes({ foes }: { foes: readonly FoeCount[] }) {
  return (
    <span className="foes">
      {byMenace(foes).map(({ kind, count }) => (
        <span key={kind} data-tip={`${t.war.foes(kind, count)}\n${t.war.about[kind]}`}>
          <Icon name={kind} />
          <strong aria-label={t.war.foes(kind, count)}>{t.format.number(count)}</strong>
        </span>
      ))}
    </span>
  );
}

/** Below the belt: who is coming, from where and when, and the one thing that helps now. */
export function Coming() {
  const raid = useHud(comingOf);
  const advice = useHud(({ war, people }) =>
    raid?.scout
      ? t.war.scoutAdvice
      : raid
        ? t.war.advice(worstOf(raid.foes), { armed: war.arms, down: people.on_ground > 0, ahead: raid.ahead })
        : '',
  );
  const share = useShare(raid?.ticks ?? 0);
  const burn = useBurn();
  if (!raid) return null;
  const worst = worstOf(raid.foes);
  const title = raid.scout ? t.war.scout : t.war.title[worst];
  const single = raid.foes.length === 1 && raid.foes[0]!.count === 1;
  return (
    <section className="cloth-panel urgent" role="alert">
      <Icon name={worst} className="twice" />
      <div>
        <span className="urgent-title">
          <strong className="big">{title}</strong>
          {!single && <Foes foes={raid.foes} />}
        </span>
        <span className="anger">
          <span>{raid.ahead ? t.war.ahead : t.war.behind}</span>
          <Bar value={share * 1000} tone="poor" label={title} text={t.format.span(raid.ticks)} />
          <strong>{t.format.span(raid.ticks)}</strong>
        </span>
        <p>{advice}</p>
        {!raid.ahead && burn.ready && <BurnRoad />}
      </div>
    </section>
  );
}

/** Who is here and where, in one thin line, and the Wyrm for itself. */
export function Fight() {
  const { here, aboard, climbing, on_ground, far, wyrm } = useHud(({ war }) => ({
    here: war.here,
    aboard: war.aboard,
    climbing: war.climbing,
    on_ground: war.on_ground,
    far: war.far,
    wyrm: war.wyrm,
  }));
  const burn = useBurn();
  if (wyrm) return <Wyrm {...wyrm} />;
  if (here.length === 0) return null;
  return (
    <section className="panel strip" role="status" aria-label={t.war.here}>
      {/* If all are of one kind, the places count them. */}
      {here.length > 1 ? <Foes foes={here} /> : <Icon name={here[0]!.kind} />}
      <span className="places">
        {aboard > 0 && <strong className="lacking">{t.war.aboard(aboard)}</strong>}
        {climbing > 0 && <strong>{t.war.climbing(climbing)}</strong>}
        {on_ground > 0 && <span>{t.war.below(on_ground)}</span>}
        {far > 0 && <span className="soft">{t.war.far(far)}</span>}
      </span>
      {burn.holds > 0 && burn.ready && <BurnRoad />}
    </section>
  );
}

function Wyrm({ strength, toss_now, stomp_now, stomp_soon }: WyrmHud) {
  const moment = toss_now !== null ? t.war.wyrmRears : stomp_now !== null ? t.war.wyrmBelow : null;
  return (
    <section className="wyrm" role="status">
      <span className="wyrm-bar">
        <Bar value={strength} tone="poor" label={t.war.wyrm} text={t.format.percent(strength)} />
        <strong>{stomp_soon === null ? t.war.wyrm : t.war.wyrmComes}</strong>
      </span>
      {moment && (
        <strong className="big moment" role="alert">
          {moment}
        </strong>
      )}
    </section>
  );
}

// ------------------------------------------------------- the four blows

interface Blow {
  id: 'stomp' | 'toss' | 'roar' | 'shake_off';
  letter: string;
  icon: IconName;
  command: Command;
}

export const BLOWS: readonly Blow[] = [
  { id: 'stomp', letter: 'C', icon: 'stomp', command: { do: 'stomp' } },
  { id: 'toss', letter: 'V', icon: 'toss', command: { do: 'toss' } },
  { id: 'roar', letter: 'T', icon: 'roar', command: { do: 'roar' } },
  { id: 'shake_off', letter: 'G', icon: 'shake', command: { do: 'shake_off' } },
];

/** While there is fighting: the beast strikes, the people take up arms. */
export function Blows() {
  const { act } = useGame();
  const war = useHud(({ war: w }) => ({ blows: w.blows, arms: w.arms, up: w.aboard + w.climbing }));
  const { under_hooves, before_horns, in_earshot } = war.blows;
  const hits = { stomp: under_hooves, toss: before_horns, roar: in_earshot, shake_off: war.up };
  return (
    <div className="blows">
      {BLOWS.map((blow) => (
        <BlowButton key={blow.id} {...blow} wait={war.blows[blow.id]} hits={hits[blow.id]} onStrike={act} />
      ))}
      <button
        type="button"
        className="button blow arms"
        aria-pressed={war.arms}
        aria-label={war.arms ? t.war.inArms : t.war.arms}
        data-tip={
          war.arms ? `${t.war.standDown} (M)\n${t.war.standDownAbout}` : `${t.war.arms} (M)\n${t.war.armsAbout}`
        }
        onClick={() => act({ do: 'arms', on: !war.arms })}
      >
        <Icon name="arms" className="twice" />
        <span className="blow-name">{war.arms ? t.war.inArms : t.war.arms}</span>
        <kbd>M</kbd>
        {war.arms && <Icon name="check" className="on" />}
      </button>
    </div>
  );
}

interface BlowButtonProps extends Blow {
  /** Ticks. */
  wait: number;
  /** Foes it would hit right now. */
  hits: number;
  onStrike: (command: Command) => void;
}

function BlowButton({ id, letter, icon, command, wait, hits, onStrike }: BlowButtonProps) {
  const share = useShare(wait);
  const about = wait > 0 ? t.beast.waits(t.format.duration(wait)) : hits > 0 ? t.war.hits(hits) : '';
  return (
    <button
      type="button"
      className={`button blow ${hits > 0 && wait === 0 ? 'now' : ''}`}
      aria-disabled={wait > 0 || undefined}
      aria-label={t.war.blows[id]}
      data-tip={`${t.war.blows[id]} (${letter})\n${t.war.blowsAbout[id]}${about && `\n${about}`}`}
      onClick={wait > 0 ? undefined : () => onStrike(command)}
    >
      <Icon name={icon} className="twice" />
      <span className="blow-name">{t.war.blows[id]}</span>
      {wait > 0 ? <b className="seconds">{Math.ceil(wait / 10)}</b> : <kbd>{letter}</kbd>}
      {wait > 0 && <i className="sweep" style={{ width: `${share * 100}%` }} />}
      {hits > 0 && wait === 0 && <b className="crew">{hits}</b>}
    </button>
  );
}
