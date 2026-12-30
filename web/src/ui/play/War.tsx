import { useRef } from 'react';
import type { Command, FoeCount, FoeKind, Hud, RaidHud, WyrmHud } from '../../generated/types';
import { t } from '../../i18n';
import { byMenace } from '../../world/war/foe-looks';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Bar } from '../parts/Bar';
import { Keyed } from '../parts/Keyed';
import { Icon, type IconName } from '../parts/Sprite';
import { seenHints } from '../settings';
import { BurnRoad, canBurn } from './BurnRoad';
import { useLearning } from './Hints';
import { Dry } from './Dry';
import { againstDry, isDark, isDry } from './dunes';
import { Hosts } from './Hosts';
import { Hush, isHush } from './Hush';
import type { Words } from './sky';
import { BUILDING_ICONS, buildingKinds } from './tables';
import { againstHosts, isHosted } from './wood';

/** So long it has to be able to hurry before haste is any advice, in ticks. Once a chain holds, that pulls at it besides. */
const HURRIES = 150;
const HURRIES_CHAINED = 200;
/** Whoever rests until they are here still needs so much of a lead after that, in ticks. */
const LEFT_FOR_IT = 300;

/** The worst first: it gives the attack its name. */
const worstFirst = (foes: readonly FoeCount[]) => foes.toSorted((a, b) => byMenace(a.kind, b.kind));
export const worstOf = (foes: readonly FoeCount[]): FoeKind | null => worstFirst(foes)[0]?.kind ?? null;

/** Whoever is here is not to be fought, and a line of its own says what helps instead. */
export const isUnfought = (hud: Pick<Hud, 'war'>): boolean => isHush(hud) || isDry(hud) || isHosted(hud);

/** What an attack is called and shown as. In the dark there are only torches until somebody can tell who carries them. */
export function faceOf({ foes, ahead, scout }: RaidHud): { icon: IconName; title: string } {
  const worst = worstOf(foes);
  if (!worst) return { icon: 'fire', title: t.war.torches(ahead) };
  return { icon: worst, title: scout ? t.war.scout : t.war.title[worst] };
}

/** Who has been announced, but cannot do any harm yet: the next attack, or hounds until the first of them can bite. */
export function comingOf({ war, hounds }: Pick<Hud, 'war' | 'hounds'>): RaidHud | null {
  if (war.coming) return war.coming;
  if (hounds.coming === null) return null;
  return {
    foes: [{ kind: 'hound', count: hounds.count }],
    ahead: false,
    scout: false,
    ticks: hounds.coming,
    known: true,
  };
}

/** Somebody is announced or here, or our people are still in arms. */
export const isFight = (hud: Pick<Hud, 'war' | 'hounds'>): boolean =>
  comingOf(hud) !== null || hud.war.here.length > 0 || hud.war.arms;

/** Who is here and fights. As long as the first of them are still on their way, their card speaks for them. */
export function fightersOf(hud: Pick<Hud, 'war' | 'hounds'>): readonly FoeCount[] {
  const { here, aboard, climbing, on_ground } = hud.war;
  if (comingOf(hud) && aboard + climbing + on_ground === 0) return [];
  return here.filter(({ kind }) => kind !== 'hound' || hud.hounds.coming === null);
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
      {worstFirst(foes).map(({ kind, count }) => (
        <span key={kind} data-tip={`${t.war.foes(kind, count)}\n${t.war.about[kind]}`}>
          <Icon name={kind} />
          <strong aria-label={t.war.foes(kind, count)}>{t.format.number(count)}</strong>
        </span>
      ))}
    </span>
  );
}

/** Below the belt: who is coming and when, the one thing that helps now, and what we have against them. */
export function Coming({ fire }: { fire: boolean }) {
  const raid = useHud(comingOf);
  const worst = raid && worstOf(raid.foes);
  const advice = useHud((hud) => {
    const { war, beast } = hud;
    if (!raid) return '';
    if (!worst) return t.war.unknownAdvice(war.arms);
    if (raid.scout) return t.war.scoutAdvice;
    return t.war.advice(worst, {
      armed: war.arms,
      ahead: raid.ahead,
      lies: beast.motion === 'exhausted',
      strong: beast.haste > (worst === 'cart' ? HURRIES_CHAINED : HURRIES),
      dark: isDark(hud),
      chased: hud.frost.lead < raid.ticks + LEFT_FOR_IT,
    });
  });
  const share = useShare(raid?.ticks ?? 0);
  const looks = useReadable(seenHints).includes('look');
  useLearning(looks ? null : 'look');
  if (!raid) return null;
  const { icon, title } = faceOf(raid);
  const single = raid.foes.length === 1 && raid.foes[0]!.count === 1;
  const side = raid.ahead ? t.war.ahead : t.war.behind;
  return (
    <section className="cloth-panel threat" role="alert">
      <Icon name={icon} className="twice" />
      <div>
        <span className="threat-title">
          <strong className="big">{title}</strong>
          {!single && worst && <Foes foes={raid.foes} />}
        </span>
        <span className="anger" data-tip={worst ? side : `${side}\n${t.war.uncountedAbout}`}>
          <Bar value={share * 1000} tone="poor" label={`${title} ${side}`} text={t.format.span(raid.ticks)} />
          <strong>{t.format.span(raid.ticks)}</strong>
        </span>
        <p>
          <Keyed text={advice} />
          {!looks && (
            <span className="soft">
              {' '}
              <Keyed text={t.war.look(raid.ahead)} />
            </span>
          )}
        </p>
        {fire && <BurnRoad />}
      </div>
      {worst && <Counters foe={worst} />}
    </section>
  );
}

/** What of ours is made for the worst of them. What we do not have is only a shadow, and something to think of before the next time. */
function Counters({ foe }: { foe: FoeKind }) {
  const { session } = useGame();
  const { by } = session.catalog.counters.find((counter) => counter.foe === foe)!;
  const standing = buildingKinds(session);
  if (by.length === 0) return null;
  return (
    <span className="counters">
      {by.map((kind) => {
        const has = standing.has(kind);
        const words = (has ? t.war.counters : t.war.lacks)(t.buildings[kind]);
        return (
          <span key={kind} className={has ? undefined : 'missing'} role="img" aria-label={words} data-tip={words}>
            <Icon name={BUILDING_ICONS[kind]} />
          </span>
        );
      })}
    </span>
  );
}

/**
 * Where an attack from behind offers to burn the road, if at all: on its card
 * or in the line of the fight. Then the button stands nowhere else. The line
 * has no room for the name of a house, and none goes into the fire unnamed.
 */
export function fireAt(hud: Pick<Hud, 'war' | 'hounds' | 'deeds'>, announced: boolean): 'card' | 'line' | null {
  const { burn } = hud.deeds;
  if (!canBurn(burn)) return null;
  if (announced && comingOf(hud)?.ahead === false) return 'card';
  const holds = burn.holds > 0 && burn.blocked === null;
  return holds && !hud.war.wyrm && !isUnfought(hud) && fightersOf(hud).length > 0 ? 'line' : null;
}

/** Room for the line of a fight from its announcement to its end, so that a card below it never moves. In art pixels. */
export function roomForFight(hud: Pick<Hud, 'war' | 'hounds'>): number {
  const coming = comingOf(hud);
  const foes = [...hud.war.here, ...(coming?.foes ?? [])];
  if (foes.length === 0 && !coming) return 0;
  // The strength of the Wyrm and the call in the right moment, or whom nobody should fight and what helps.
  return foes.some(({ kind }) => kind === 'wyrm') || isUnfought(hud) ? 44 : 30;
}

/** Who is here and where, in one thin line, and the Wyrm for itself. `told`: what those whom nobody should fight have just done. */
export function Fight({ fire, told }: { fire: boolean; told: Words | null }) {
  const { here, hush, dry, hosted, aboard, climbing, on_ground, far, wyrm } = useHud(({ war, hounds }) => ({
    here: fightersOf({ war, hounds }),
    hush: isHush({ war }),
    dry: isDry({ war }),
    hosted: isHosted({ war }),
    aboard: war.aboard,
    climbing: war.climbing,
    on_ground: war.on_ground,
    far: war.far,
    wyrm: war.wyrm,
  }));
  if (wyrm) return <Wyrm {...wyrm} />;
  if (hush) return <Hush told={told} />;
  if (dry) return <Dry told={told} />;
  if (hosted) return <Hosts told={told} />;
  if (here.length === 0) return null;
  const near = aboard + climbing > 0;
  return (
    <section className={near ? 'panel strip near' : 'panel strip'} role="status" aria-label={t.war.here}>
      {/* If all are of one kind, the places count them. */}
      {here.length > 1 ? <Foes foes={here} /> : <Icon name={here[0]!.kind} />}
      <span className="places">
        {aboard > 0 && <strong className="lacking">{t.war.aboard(aboard)}</strong>}
        {climbing > 0 && <strong>{t.war.climbing(climbing)}</strong>}
        {on_ground > 0 && <span className="away">{t.war.below(on_ground)}</span>}
        {/* Where the button needs the room, the boards at the edge of the picture tell of them. */}
        {far > 0 && !(fire && (near || on_ground > 0)) && <span className="away soft">{t.war.far(far)}</span>}
      </span>
      {fire && <BurnRoad narrow />}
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
  const war = useHud((hud) => {
    const { war: w, beast } = hud;
    return {
      blows: w.blows,
      arms: w.arms,
      up: w.aboard + w.climbing,
      lies: beast.motion === 'exhausted',
      // Whoever calls to arms has decided to be loud. Until then every blow costs more than it brings.
      quiet: isHush(hud) && !w.arms,
      // The light does it for nothing. Then only what leads there calls.
      spared: isDry(hud) && !w.arms && againstDry(hud).spared,
      // A shake costs little once everybody holds on.
      holds: isHosted(hud) && againstHosts(hud).calls,
    };
  });
  const { under_hooves, before_horns, in_earshot } = war.blows;
  const hits = { stomp: under_hooves, toss: before_horns, roar: in_earshot, shake_off: war.up };
  const { refused } = war.blows;
  const names = war.lies ? { ...t.war.blows, stomp: t.war.kick } : t.war.blows;
  const effects = war.lies ? { ...t.war.blowsAbout, ...t.war.lyingAbout } : t.war.blowsAbout;
  return (
    <div className="blows">
      {BLOWS.map((blow, i) => (
        <BlowButton
          key={blow.id}
          {...blow}
          wait={war.blows[blow.id]}
          refused={refused[i]! ? (war.lies ? t.war.liesThere : t.rejects({ why: 'beast_unwilling' })) : null}
          name={names[blow.id]}
          effect={war.quiet ? `${effects[blow.id]}\n${t.gauges.stir.loud}` : effects[blow.id]}
          hits={hits[blow.id]}
          loud={war.quiet}
          spared={war.spared || (blow.id === 'shake_off' && war.holds)}
          told={blow.id === 'shake_off' ? t.war.shakes : t.war.hits}
          onStrike={act}
        />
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

interface BlowButtonProps extends Omit<Blow, 'id'> {
  name: string;
  /** What it does and costs. */
  effect: string;
  /** Ticks. */
  wait: number;
  /** Why it would not do it now even if it were ready. */
  refused: string | null;
  /** Foes it would hit right now. */
  hits: number;
  /** The noise is worse than whoever it would hit: the ear stands where otherwise their number calls. */
  loud: boolean;
  /** It would hit somebody, but there is something better to do. */
  spared: boolean;
  /** What becomes of those. */
  told: (count: number) => string;
  onStrike: (command: Command) => void;
}

function BlowButton(props: BlowButtonProps) {
  const { name, effect, letter, icon, command, wait, refused, hits, loud, spared, told, onStrike } = props;
  const share = useShare(wait);
  const ready = wait === 0 && refused === null;
  const about = wait > 0 ? t.beast.waits(t.format.duration(wait)) : (refused ?? (hits > 0 ? told(hits) : ''));
  return (
    <button
      type="button"
      className={hits > 0 && ready && !loud && !spared ? 'button blow now' : 'button blow'}
      aria-disabled={!ready || undefined}
      aria-label={name}
      data-tip={`${name} (${letter})\n${effect}${about && `\n${about}`}`}
      onClick={wait > 0 ? undefined : () => onStrike(command)}
    >
      <Icon name={icon} className="twice" />
      <span className="blow-name">{name}</span>
      {wait > 0 ? <b className="seconds">{Math.ceil(wait / 10)}</b> : <kbd>{letter}</kbd>}
      {wait > 0 && <i className="sweep" style={{ width: `${share * 100}%` }} />}
      {loud && ready && <Icon name="stir" className="price" />}
      {hits > 0 && ready && !loud && <b className={hits > 9 ? 'crew many' : 'crew'}>{hits}</b>}
    </button>
  );
}
