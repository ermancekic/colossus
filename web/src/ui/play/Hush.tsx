import type { ReactNode } from 'react';
import type { FoeKind, Hud } from '../../generated/types';
import { Head } from '../../generated/layout';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Keyed } from '../parts/Keyed';
import { Icon, type IconName } from '../parts/Sprite';
import { isStill } from './danger';
import { againstDry, isDry } from './dunes';
import { isWashed } from './tide';
import { againstHosts, isCalled, isHosted } from './wood';
import type { Words } from './sky';
import { isGustNear } from './worries';

/** Whoever fights these wakes the next: some lose us once nobody moves, one waits for the horn. */
const UNFOUGHT: ReadonlySet<FoeKind> = new Set<FoeKind>(['hushed', 'ringer']);

/** Nobody is here but those who only listen. Then arms and blows make it worse. */
export const isHush = ({ war }: Pick<Hud, 'war'>): boolean =>
  !war.coming && war.here.length > 0 && war.here.every(({ kind }) => UNFOUGHT.has(kind));

const countOf = ({ war }: Pick<Hud, 'war'>, kind: FoeKind) => war.here.find((foes) => foes.kind === kind)?.count ?? 0;
/** Called to arms, and nothing keeps the arms still: they rest as well once the beast stands and everybody holds on. */
const isFight = ({ beast, war }: Pick<Hud, 'beast' | 'war'>) => war.arms && !(isStill(beast) && beast.bracing);
/** Nobody else gets up any more, and whoever walks on is out before anybody could lose us. So is whoever fights. */
const isAlmostOut = (hud: Pick<Hud, 'land' | 'beast' | 'war'>) =>
  hud.land?.lull === 'border' && (isFight(hud) || !isStill(hud.beast));
/** The border lies behind us, but whoever was among us has come along. They soon have enough of it, whatever we do. */
const isBeyond = ({ land, route }: Pick<Hud, 'land' | 'route'>) =>
  land?.lull === 'border' && route.leg_left > route.leg_length / 2;

/** Ticks until they lose somebody who begins to stand still now, and what we need to get away after that. */
const TAKES = 250;
const GETS_AWAY = 60;
/** The Frost would be here before they lose us, and it finds everybody. Whoever has almost done it goes on standing. */
export function isTooCold(hud: Hud): boolean {
  const { frost, beast } = hud;
  const left = isStill(beast) && beast.bracing ? losesUsIn(hud, true) : null;
  return frost.lead < (left === null ? TAKES : left + GETS_AWAY);
}

export type Call = 'rest' | 'slow' | 'steady' | 'brace' | 'horn';

/**
 * What is still to be done about them. The keys for it hop on their buttons, as
 * for a wish of the beast. While somebody rings nobody gets quiet, so that comes
 * first and calls alone. Whoever walks in his sleep only needs soft steps,
 * whoever lay in the shade is left there, and against a gust everybody has to
 * hold on.
 */
export function callsOf(hud: Hud): Call[] {
  const { beast, land, war } = hud;
  if (!isHush(hud)) {
    if (isGustNear(hud)) return ['brace'];
    // Between two waves of a deep it helps the same.
    if (isCalled(hud) || isWashed(hud)) {
      const calls: [Call, boolean][] = [
        ['brace', !beast.bracing],
        ['steady', isStill(beast)],
      ];
      return calls.filter(([, due]) => due).map(([call]) => call);
    }
    if (isDry(hud)) return againstDry(hud).calls ? ['steady'] : [];
    if (isHosted(hud)) return againstHosts(hud).calls ? ['brace'] : [];
    return land?.walker?.wakes && !war.coming && war.here.length === 0 && !isTooCold(hud) ? ['slow'] : [];
  }
  if (countOf(hud, 'ringer') > 0) return ['horn'];
  if (!land?.awake || isFight(hud) || isAlmostOut(hud)) return [];
  if (isTooCold(hud)) return isStill(beast) ? ['steady'] : [];
  const calls: [Call, boolean][] = [
    ['rest', !isStill(beast)],
    ['brace', !beast.bracing],
  ];
  return calls.filter(([, due]) => due).map(([call]) => call);
}

/** Awake or asleep, he would hear that somebody else has the watch. */
export const relievesWatch = ({ land }: Pick<Hud, 'land'>): boolean =>
  !!land?.ringer?.hears_horn && land.ringer.state !== 'over';

/** Why the horn would do nothing now, `null` if somebody is to hear it. */
export function deafTo(hud: Hud): string | null {
  const { people, beast, land } = hud;
  if (people.on_ground > 0 || beast.wish?.wish === 'horn' || relievesWatch(hud)) return null;
  const waits = land?.ringer?.state === 'idle' && land.ringer.ahead > 0;
  return waits ? t.rejects({ why: 'too_far_to_hear' }) : t.nobodyDown;
}

/** What helps now. */
export function adviceOf(hud: Hud): string {
  const { beast } = hud;
  const facts = { still: isStill(beast), holds: beast.bracing, armed: isFight(hud) };
  if (countOf(hud, 'ringer') > 0) return t.war.answer(countOf(hud, 'hushed') > 0 ? facts : null);
  if (!isAlmostOut(hud)) return isTooCold(hud) && !facts.armed ? t.war.tooCold : t.war.hush(facts);
  return isBeyond(hud) ? t.war.beyond : t.war.almostOut;
}

/** Ticks until they lose us. Nobody can tell before the beast `stands`, nor as long as somebody still strikes. */
export function losesUsIn(hud: Hud, stands: boolean): number | null {
  const { land } = hud;
  if (!land?.awake) return null;
  if (isBeyond(hud)) return land.ticks;
  return stands && !isFight(hud) && !land.causes.some(({ cause }) => cause === 'fighting') ? land.ticks : null;
}

interface AdvisedProps {
  /** Who is here, and where. */
  children: ReactNode;
  advice: string;
  /** Until when. */
  ends: ReactNode;
  urgent?: boolean;
}

/** Whoever is not to be fought: where they are, and below that the one thing that helps. */
export function Advised({ children, advice, ends, urgent }: AdvisedProps) {
  return (
    <section className="panel strip hush" role="status" aria-label={t.war.here}>
      <span className="places">{children}</span>
      <strong role={urgent ? 'alert' : undefined}>
        <Keyed text={advice} /> {ends && <span className="ends">{ends}</span>}
      </strong>
    </section>
  );
}

interface WhereaboutsProps {
  icon: IconName;
  /** What they have just done, where the sky has no room for it. */
  told: Words | null;
  aboard: number;
  climbing: number;
  below: number;
}

/** So many of them are up here, on their way and on the road, or what they have just done. */
export function Whereabouts({ icon, told, aboard, climbing, below }: WhereaboutsProps) {
  return (
    <>
      <Icon name={icon} />
      {told ? (
        <strong className={told.dark ? 'lacking' : undefined}>{told.line}</strong>
      ) : (
        <>
          {aboard > 0 && <strong className="lacking">{t.war.aboard(aboard)}</strong>}
          {climbing > 0 && <strong>{t.war.climbing(climbing)}</strong>}
          {below > 0 && <span className="away">{t.war.below(below)}</span>}
        </>
      )}
    </>
  );
}

/**
 * Those who listen for us: how many stand between us, how long until they lose
 * us, and what helps. `told`: what they have just done, where the sky has no
 * room for it.
 */
export function Hush({ told }: { told: Words | null }) {
  const { session } = useGame();
  const { hushed, rings, aboard, climbing, awake, left, advice } = useHud((hud) => {
    const { war, land } = hud;
    const ticks = losesUsIn(hud, session.frame.current[Head.Speed] === 0);
    return {
      hushed: countOf(hud, 'hushed'),
      rings: countOf(hud, 'ringer') > 0,
      aboard: war.aboard,
      climbing: war.climbing,
      // Whoever is told to walk on does not wait for that.
      left: ticks === null || isTooCold(hud) ? null : t.format.span(ticks),
      awake: land?.awake ?? false,
      advice: adviceOf(hud),
    };
  });
  const below = hushed - aboard - climbing;
  if (!awake && !rings)
    return (
      <section className="panel strip" role="status" aria-label={t.war.here}>
        <Icon name="hushed" />
        <strong>{t.war.goesToBed}</strong>
      </section>
    );
  return (
    <Advised advice={advice} ends={left && !rings ? `${t.gauges.stir.ends} ${left}` : null} urgent={rings}>
      <Icon name={hushed > 0 ? 'hushed' : 'ringer'} />
      {told ? (
        <strong className={told.dark ? 'lacking' : undefined}>{told.line}</strong>
      ) : (
        <>
          {aboard > 0 && <strong className="lacking">{t.war.between(aboard)}</strong>}
          {climbing > 0 && <span>{t.war.climbing(climbing)}</span>}
          {below > 0 && <span className="away">{t.war.below(below)}</span>}
          {rings && <span className={hushed > 0 ? 'spare' : undefined}>{t.war.watches}</span>}
        </>
      )}
    </Advised>
  );
}
