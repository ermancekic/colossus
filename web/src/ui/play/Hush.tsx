import type { FoeKind, Hud } from '../../generated/types';
import { t } from '../../i18n';
import { useHud } from '../game';
import { Icon } from '../parts/Sprite';

/** Whoever fights these wakes the next: some lose us once nobody moves, one waits for the horn. */
const UNFOUGHT: ReadonlySet<FoeKind> = new Set<FoeKind>(['hushed', 'ringer']);

/** Nobody is here but those who only listen. Then arms and blows make it worse. */
export const isHush = ({ war }: Pick<Hud, 'war'>): boolean =>
  !war.coming && war.here.length > 0 && war.here.every(({ kind }) => UNFOUGHT.has(kind));

const countOf = ({ war }: Pick<Hud, 'war'>, kind: FoeKind) => war.here.find((foes) => foes.kind === kind)?.count ?? 0;
/** The beast stands, or is about to. */
export const isStill = ({ pace, motion }: Hud['beast']): boolean => pace === 'rest' || motion !== 'walking';

export type Call = 'rest' | 'brace' | 'horn';

/** What is still to be done about them. The buttons for it call, as for a wish of the beast. */
export function callsOf(hud: Hud): Call[] {
  if (!isHush(hud)) return [];
  const { beast, land, war } = hud;
  const hide = land?.awake && !war.arms && countOf(hud, 'hushed') > 0;
  const calls: [Call, boolean | undefined][] = [
    ['horn', countOf(hud, 'ringer') > 0 && !land?.over],
    ['rest', hide && !isStill(beast)],
    ['brace', hide && !beast.bracing],
  ];
  return calls.filter(([, due]) => due).map(([call]) => call);
}

/** The one thing that helps now. */
function adviceOf(hud: Hud): string {
  const { war, land, beast } = hud;
  if (countOf(hud, 'ringer') > 0) return land?.over ? t.war.ringsAlone : t.war.answer;
  return t.war.hush({ still: isStill(beast), holds: beast.bracing, armed: war.arms });
}

/** Those who listen for us: how many stand between us, how long until they lose us, and what helps. */
export function Hush() {
  const { hushed, rings, aboard, climbing, awake, left, advice } = useHud((hud) => {
    const { war, land } = hud;
    return {
      hushed: countOf(hud, 'hushed'),
      rings: countOf(hud, 'ringer') > 0,
      aboard: war.aboard,
      climbing: war.climbing,
      left: land?.awake && land.ticks !== null ? t.format.span(land.ticks) : null,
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
        {aboard > 0 && <strong className="lacking">{t.war.between(aboard)}</strong>}
        {climbing > 0 && <span>{t.war.climbing(climbing)}</span>}
        {below > 0 && <span className="away">{t.war.below(below)}</span>}
        {rings && <span className={hushed > 0 ? 'spare' : undefined}>{t.war.rings}</span>}
        {left && (
          <strong className="ends">
            <span className="spare">{t.gauges.stir.ends}</span> {left}
          </strong>
        )}
      </span>
      <strong role={rings ? 'alert' : undefined}>{advice}</strong>
    </section>
  );
}
