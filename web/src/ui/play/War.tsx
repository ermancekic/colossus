import { useRef } from 'react';
import type { Command, FoeCount, FoeKind, RaidHud, WyrmHud } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Icon, type IconName } from '../parts/Sprite';

/** The worst first: it gives the attack its name. */
const MENACE: readonly FoeKind[] = ['wyrm', 'troll', 'cart', 'butcher', 'reaver', 'archer', 'crow', 'hound'];
const byMenace = (foes: readonly FoeCount[]) =>
  [...foes].sort((a, b) => MENACE.indexOf(a.kind) - MENACE.indexOf(b.kind));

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
        <span key={kind} data-tip={`${t.war.foes(kind, count)}\n${t.war.advice[kind]}`}>
          <Icon name={kind} />
          <strong aria-label={t.war.foes(kind, count)}>{t.format.number(count)}</strong>
        </span>
      ))}
    </span>
  );
}

/** Below the belt: who is coming, from where and when; then who is here; and the Wyrm for itself. */
export function Threat() {
  const war = useHud(({ war: w }) => ({
    coming: w.coming,
    here: w.here,
    aboard: w.aboard,
    wyrm: w.wyrm,
    chained: w.chains > 0,
  }));
  if (war.wyrm) return <Wyrm {...war.wyrm} />;
  if (war.coming) return <Coming {...war.coming} />;
  if (war.here.length === 0) return null;
  return (
    <section className="panel here" role="status" aria-label={t.war.here}>
      <Foes foes={war.here} />
      {war.aboard > 0 && <strong className="lacking">{t.war.aboard(war.aboard)}</strong>}
      {war.chained && <span>{t.war.chained}</span>}
    </section>
  );
}

function Coming({ foes, ahead, scout, ticks }: RaidHud) {
  const [worst] = byMenace(foes);
  const share = useShare(ticks);
  const title = scout ? t.war.scout : t.war.title[worst!.kind];
  return (
    <section className="cloth-panel coming" role="alert">
      <Icon name={worst!.kind} className="twice" />
      <div>
        <span className="coming-title">
          <strong className="big">{title}</strong>
          {(foes.length > 1 || worst!.count > 1) && <Foes foes={foes} />}
        </span>
        <span className="anger">
          {ahead ? t.war.ahead : t.war.behind}
          <Bar value={share * 1000} tone="poor" label={title} text={t.format.duration(ticks)} />
          <strong>{t.format.duration(ticks)}</strong>
        </span>
        <p>{scout ? t.war.scoutAdvice : t.war.advice[worst!.kind]}</p>
      </div>
    </section>
  );
}

function Wyrm({ strength, toss_now, stomp_now, stomp_soon }: WyrmHud) {
  const moment = toss_now !== null ? t.war.wyrmRears : stomp_now !== null ? t.war.wyrmBelow : null;
  return (
    <section className="wyrm" role="status">
      <strong>{t.war.wyrm}</strong>
      <Bar value={strength} tone="poor" label={t.war.wyrm} text={t.format.percent(strength)} />
      {moment && (
        <strong className="big moment" role="alert">
          {moment}
        </strong>
      )}
      {stomp_soon !== null && <strong>{t.war.wyrmComes}</strong>}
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

/** In the place of the balance while there is fighting: the beast strikes, the people take up arms. */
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
        className="button blow"
        aria-pressed={war.arms}
        aria-label={war.arms ? t.war.standDown : t.war.arms}
        data-tip={`${war.arms ? t.war.standDown : t.war.arms} (M)\n${war.arms ? t.war.standDownAbout : t.war.armsAbout}`}
        onClick={() => act({ do: 'arms', on: !war.arms })}
      >
        <Icon name="arms" className="twice" />
        <span className="blow-name">{war.arms ? t.war.standDown : t.war.arms}</span>
        <kbd>M</kbd>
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
