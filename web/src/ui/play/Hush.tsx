import type { FoeKind, Hud } from '../../generated/types';
import { Head } from '../../generated/layout';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Icon } from '../parts/Sprite';
import type { Words } from './sky';

/** Whoever fights these wakes the next: some lose us once nobody moves, one waits for the horn. */
const UNFOUGHT: ReadonlySet<FoeKind> = new Set<FoeKind>(['hushed', 'ringer']);

/** Nobody is here but those who only listen. Then arms and blows make it worse. */
export const isHush = ({ war }: Pick<Hud, 'war'>): boolean =>
  !war.coming && war.here.length > 0 && war.here.every(({ kind }) => UNFOUGHT.has(kind));

const countOf = ({ war }: Pick<Hud, 'war'>, kind: FoeKind) => war.here.find((foes) => foes.kind === kind)?.count ?? 0;
/** The beast stands, or is about to. */
export const isStill = ({ pace, motion }: Hud['beast']): boolean => pace === 'rest' || motion !== 'walking';

/** Units before the border on which nobody else gets up. Whoever walks on is out before anybody could lose us. */
const ALMOST_OUT = 200;
const isAlmostOut = ({ route, beast }: Pick<Hud, 'route' | 'beast'>) => !isStill(beast) && route.leg_left <= ALMOST_OUT;

export type Call = 'rest' | 'brace' | 'horn';

/**
 * What is still to be done about them. The keys for it hop on their buttons, as
 * for a wish of the beast. While somebody rings nobody gets quiet, so that comes
 * first and calls alone.
 */
export function callsOf(hud: Hud): Call[] {
  if (!isHush(hud)) return [];
  if (countOf(hud, 'ringer') > 0) return ['horn'];
  const { beast, land, war } = hud;
  if (!land?.awake || war.arms || isAlmostOut(hud)) return [];
  const calls: [Call, boolean][] = [
    ['rest', !isStill(beast)],
    ['brace', !beast.bracing],
  ];
  return calls.filter(([, due]) => due).map(([call]) => call);
}

/** Why the horn would do nothing now, `null` if somebody is to hear it. */
export function deafTo(hud: Hud): string | null {
  const { people, beast, route } = hud;
  if (people.on_ground > 0 || beast.wish?.wish === 'horn' || callsOf(hud).includes('horn')) return null;
  return route.marks.some(({ state, ahead }) => state === 'idle' && ahead > 0) ? t.hornTooFar : t.nobodyDown;
}

/** What helps now. */
export function adviceOf(hud: Hud): string {
  const { war, beast } = hud;
  const facts = { still: isStill(beast), holds: beast.bracing, armed: war.arms };
  if (countOf(hud, 'ringer') > 0) return t.war.answer(countOf(hud, 'hushed') > 0 ? facts : null);
  return !war.arms && isAlmostOut(hud) ? t.war.almostOut : t.war.hush(facts);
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
    // Until the beast has come to a halt nobody can tell. Whoever is in arms does not wait for it.
    const stands = session.frame.current[Head.Speed] === 0;
    return {
      hushed: countOf(hud, 'hushed'),
      rings: countOf(hud, 'ringer') > 0,
      aboard: war.aboard,
      climbing: war.climbing,
      left: land?.awake && !war.arms && stands && land.ticks !== null ? t.format.span(land.ticks) : null,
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
    <section className="panel strip hush" role="status" aria-label={t.war.here}>
      <span className="places">
        <Icon name={hushed > 0 ? 'hushed' : 'ringer'} />
        {told ? (
          <strong className={told.dark ? 'lacking' : undefined}>{told.line}</strong>
        ) : (
          <>
            {aboard > 0 && <strong className="lacking">{t.war.between(aboard)}</strong>}
            {climbing > 0 && <span>{t.war.climbing(climbing)}</span>}
            {below > 0 && <span className="away">{t.war.below(below)}</span>}
            {rings && <span className={hushed > 0 ? 'spare' : undefined}>{t.war.rings}</span>}
          </>
        )}
      </span>
      <strong role={rings ? 'alert' : undefined}>
        {advice} {left && !rings && <span className="ends">{`${t.gauges.stir.ends} ${left}`}</span>}
      </strong>
    </section>
  );
}
