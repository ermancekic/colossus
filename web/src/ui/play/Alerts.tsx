import { Fragment, useRef } from 'react';
import type { Alert, AlertCode, Hud } from '../../generated/types';
import type { Pointed, Selection } from '../../game/view-state';
import { GOODS, t, type LiftState } from '../../i18n';
import type { SaveError } from '../../save';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Icon, type IconName } from '../parts/Sprite';
import { BurnRoad } from './BurnRoad';
import type { Detail } from './details';
import { isStill } from './danger';
import { factsOf, isDark, isRestful } from './dunes';
import { adviceOf } from './Hush';
import { invaderIds } from './tables';
import { Circle, Here, Sleep } from './Night';
import { isUnfought } from './War';
import { WeatherLine } from './Weather';
import { deepOf, isWading } from './tide';
import { edgeOf, onlyHosts } from './wood';
import { byWeight, isStormy, weatherWorry, type Worry } from './worries';

const ICONS: Record<AlertCode, IconName> = {
  beast_hungry: 'satiety',
  beast_tired: 'stamina',
  beast_hurt: 'health',
  beast_angry: 'mood',
  leaning: 'weight',
  overloaded: 'weight',
  food_low: 'food',
  no_food: 'food',
  people_hungry: 'food',
  starving: 'food',
  no_beds: 'bed',
  stores_full: 'weight',
  frost_near: 'frost',
  falling_behind: 'people',
  fork_soon: 'fork',
  no_builders: 'build',
  hounds: 'hound',
  demand: 'red',
  attack: 'reaver',
  fire: 'fire',
  chained: 'cart',
  wounded: 'wounded',
  unburied: 'grave',
  no_lift: 'build',
  idle: 'idle',
  stirring: 'stir',
  ill: 'ill',
  heat: 'heat',
  trapped: 'dry',
  caps: 'fungal',
  edge: 'bloom',
  deep: 'draft',
  swims: 'sea',
};

/** Ticks of haste it should have left once the last chain is torn: whoever sees that still has to slow it down. */
const SLOWS_DOWN = 30;
/** So long an enemy is marked. */
const POINTS_MS = 2_000;

/** Worries that a list helps to end. */
const LISTS: Partial<Record<AlertCode, Detail>> = {
  stores_full: 'stores',
  overloaded: 'stores',
  food_low: 'stores',
  // Whatever is too much goes overboard from there.
  deep: 'stores',
};

/** Herbs for one who coughs, at most. */
const CURE = 4;

/** Nobody guesses what tears a chain, or that nothing helps so well as doing nothing. */
const ADVISED: ReadonlySet<AlertCode> = new Set(['chained', 'stirring', 'heat', 'trapped', 'edge', 'deep', 'swims']);
/** The yellow rag is one of these, as long as there is something to do about the fever. */
const needsWord = ({ code, level }: Alert): boolean => ADVISED.has(code) || (code === 'ill' && level > 1);

/** What has a card, a chip or a line of its own below the belt. */
function shownElsewhere(code: AlertCode, hud: Hud): boolean {
  // Whoever is still on the road or on a rope is counted there. Whoever is among the houses is worth more than a number,
  // unless that line knows something better than to fight them.
  if (code === 'attack') return hud.war.aboard === 0 || isUnfought(hud);
  // It is not weariness that keeps it down, or a rest right here would be a mistake.
  if (code === 'beast_tired')
    return (hud.land?.gauge === 'heat' && hud.land.awake) || hud.alerts.some((other) => other.code === 'trapped');
  // Its own card says that the beast is angry, and why.
  return ['fork_soon', 'demand', 'hounds', 'beast_angry'].includes(code);
}

/** All worries, the most pressing first. */
export const useAlerts = (): readonly Worry[] =>
  useHud((hud) =>
    [...hud.alerts.filter(({ code }) => !shownElsewhere(code, hud)), ...weatherWorry(hud)].sort(byWeight),
  );

interface AlertsProps {
  alerts: readonly Worry[];
  /** Every line counts: what helps is only told on asking. */
  brief: boolean;
  saveError: SaveError | null;
  /** The road can be set on fire elsewhere. */
  burning: boolean;
  onOpen: (detail: Detail) => void;
}

/** The wish of the beast and what needs attention now, with what helps against it. A click leads there. */
export function Alerts({ alerts, brief, saveError, burning, onOpen }: AlertsProps) {
  const { session, view, act } = useGame();
  const {
    lean,
    aboard,
    armed,
    shakes,
    bracing,
    stormy,
    rises,
    helps,
    still,
    larder,
    grazes,
    awake,
    lasts,
    tears,
    bed,
    listening,
    lull,
    fever,
    cured,
    dunes,
    dark,
    edge,
    hosts,
    deep,
    wades,
    swims,
    rope,
    taken,
    reaches,
    restful,
  } = useHud((hud) => {
    const { load, war, beast, route, land, people, stores } = hud;
    return {
      lean: Math.sign(load.lean),
      aboard: war.aboard,
      armed: war.arms,
      shakes: war.blows.shake_off === 0 && !war.blows.refused[3],
      bracing: beast.bracing,
      stormy: isStormy(hud),
      /** Ticks until it gets up again, 0 unless it lies there worn out. */
      rises: beast.motion === 'exhausted' ? Math.ceil(beast.motion_left / 10) * 10 : 0,
      helps: beast.helps,
      still: isStill(beast),
      larder: stores.amounts[GOODS.indexOf('food')]! > 0,
      grazes: route.grass > 0,
      awake: land?.awake ?? false,
      lasts: beast.haste > (war.cart?.tears_in ?? 0) + SLOWS_DOWN,
      tears: war.cart?.tears ?? false,
      bed: people.next_bed,
      listening: land?.awake ? adviceOf(hud) : null,
      // At the edge they sleep on for now, but the noise is not forgotten when we leave it.
      lull: land?.lull && land.lull !== 'edge' ? t.gauges.stir.lulls[land.lull] : null,
      fever: hud.fever,
      cured:
        people.jobs.some(({ job, filled }) => job === 'keeper' && filled > 0) &&
        stores.amounts[GOODS.indexOf('herbs')]! >= CURE * (hud.fever?.ill ?? 0),
      dunes: land?.gauge === 'heat' ? { ...factsOf(hud), limit: t.format.percent(land.limit) } : null,
      dark: isDark(hud),
      edge: edgeOf(hud),
      hosts: onlyHosts(hud),
      deep: deepOf(hud, (id) => {
        const building = session.building(id);
        return building && t.theHouse(building);
      }),
      wades: isWading(hud),
      swims: people.swims === null ? null : t.format.span(people.swims),
      rope: !hud.alerts.some(({ code }) => code === 'no_lift'),
      taken: people.taken.map(({ name }) => name),
      reaches: war.blows.under_hooves > 0 && war.blows.stomp === 0,
      restful: isRestful(hud),
    };
  });
  const wish = useHud(
    ({ beast }) =>
      beast.wish && {
        kind: beast.wish.wish,
        left: Math.ceil((beast.wish.left / beast.wish.total) * 40) * 25,
        granted: beast.wish.granted,
      },
  );
  const point = (at: Pointed) => {
    view.hint.set(at);
    setTimeout(() => view.hint.get() === at && view.hint.set(null), POINTS_MS);
  };
  /** Whom the last click has shown, so that the next one shows somebody else. */
  const shown = useRef(-1);
  const show = ({ code, subject, people, buildings }: Alert) => {
    const list = LISTS[code];
    if (list) return onOpen(list);
    const next = (ids: readonly number[]) => (shown.current = ids[(ids.indexOf(shown.current) + 1) % ids.length]!);
    if (code === 'attack') {
      const invaders = invaderIds(session);
      if (invaders.length > 0) point({ type: 'foe', id: next(invaders) });
      return;
    }
    let target: Selection | null = null;
    if (code.startsWith('beast_')) target = { type: 'beast' };
    // The switch that helps is on the card of the house.
    else if (code === 'ill' && buildings.length > 0) target = { type: 'building', id: buildings[0]! };
    else if (people.length > 0) target = { type: 'resident', id: next(people) };
    else if (buildings.length > 0) target = { type: 'building', id: next(buildings) };
    else if ((code === 'fire' || code === 'no_lift' || code === 'caps') && subject !== null)
      target = { type: 'building', id: subject };
    if (target) view.selection.set(target);
  };
  const nameOf = (id: number | null) => (id === null ? null : (session.resident(id)?.name ?? null));
  const liftOf = (id: number | null): LiftState => {
    const lift = id === null ? null : session.building(id);
    if (!lift) return 'gone';
    if (lift.improving) return 'improving';
    return lift.progress < 1000 ? 'unfinished' : 'broken';
  };
  const remedyOf = ({ code, level, subject, buildings }: Alert) => {
    if (code === 'attack')
      return hosts ? t.war.hosts({ near: true, arms: armed, shakes, holds: bracing }) : t.war.remedy(armed, shakes);
    if (code === 'caps') return t.gauges.bloom.worry.capsRemedy;
    if (code === 'edge') return edge && t.gauges.bloom.edge.remedy(edge);
    if (code === 'deep') return deep && t.gauges.draft.worry.remedy(deep);
    if (code === 'swims') return t.gauges.draft.swims.remedy({ wades, lies: rises > 0, rope, holds: bracing });
    if (code === 'no_lift') return t.remediesLift[liftOf(subject)];
    // Nobody stops for a mouthful of grass while the wood calls somebody.
    if (code === 'beast_hungry') return t.feedIt({ larder, grazes: grazes && rises === 0 && edge?.calls !== null });
    if (code === 'stirring') return listening ?? lull ?? t.gauges.stir.remedy({ still, holds: bracing });
    if (code === 'heat') {
      if (!dunes) return null;
      if (awake) return t.gauges.heat.remedyLying(dunes.limit);
      return rises > 0 ? t.raise(helps) : t.gauges.heat.remedy(dunes);
    }
    if (code === 'trapped') return t.gauges.heat.trapped.remedy({ inside: level > 2, still, dark });
    if (code === 'no_beds') return t.nextBed[bed];
    if (code === 'ill') {
      const house = buildings.length > 0 ? session.building(buildings[0]!) : null;
      // One that bears a name needs no other mark.
      const known = !house || house.name !== null;
      const sick = known ? [] : house.sleepers.filter(({ id }) => session.resident(id)?.ill).map(({ name }) => name);
      return fever && t.fever.remedy(fever, house && t.theHouse(house), sick, cured);
    }
    if (code === 'chained')
      return [rises === 0 && t.unchain({ lasts, tears }), !brief && t.unchainHands].filter(Boolean).join(' ');
    // In a deep and while the wood calls a stop is the one mistake.
    if (rises === 0 && code === 'beast_tired' && (wades || edge?.calls === null)) return t.tiredOnTheWay;
    if (rises === 0) return code === 'beast_tired' && dunes && !restful ? t.gauges.heat.tired(dunes) : t.remedies[code];
    // While it lies there no advice may ask for a step.
    if (code === 'beast_tired' || code === 'frost_near') return t.raise(helps);
    return t.remediesLying[code] ?? t.remedies[code];
  };
  /** The beast lies there, and two worries end with it: what helps is said once. */
  const advised = new Set<string>();
  const advises = (alert: Alert, first: boolean, remedy: string | null | undefined) => {
    const matters = alert.code === 'chained' || (!brief && ((first && alert.level > 2) || needsWord(alert)));
    if (!matters || !remedy || advised.has(remedy)) return false;
    advised.add(remedy);
    return true;
  };
  /** On a small screen there is room for one line above an encounter. */
  const urgent = (alerts[0]?.level ?? 0) > 2;
  // In a storm and at the edge of the wood a line of their own says so.
  const held = bracing && !stormy && !brief && !wades && !(edge && edge.calls === null) && (
    <li>
      <button type="button" className="alert level-2" onClick={() => act({ do: 'brace', on: false })}>
        <Icon name="brace" />
        <span>{t.beast.allHold}</span>
      </button>
    </li>
  );
  return (
    <ul className="alerts">
      {!urgent && held}
      {wish && (
        <li className="alert wish" data-tip={`${t.wishes[wish.kind]}\n${t.wishHelp[wish.kind]}`}>
          <Icon name="mood" />
          <span>{wish.granted > 0 ? t.wishGranted : t.wishes[wish.kind]}</span>
          {/* Its patience runs out, or its wish comes true. */}
          <Bar
            value={wish.granted || wish.left}
            tone={wish.granted > 0 ? 'good' : undefined}
            label={t.wishes[wish.kind]}
            text={t.format.percent(wish.granted || wish.left)}
          />
        </li>
      )}
      {taken.length > 0 && (
        <li className="alert level-2">
          <Icon name="old_heron" />
          <span>{t.gauges.draft.basket(t.format.list(taken), taken.length, reaches)}</span>
        </li>
      )}
      {!brief && <Here wrong />}
      {alerts.map((alert, i) => {
        if (alert.code === 'weather') return <WeatherLine key={alert.code} level={alert.level} />;
        const { code, level, subject, people, buildings, missing } = alert;
        const remedy = remedyOf(alert);
        return (
          <Fragment key={code}>
            <li>
              <button
                type="button"
                className={`alert level-${level}`}
                data-tip={remedy ?? undefined}
                onClick={() => show(alert)}
              >
                <Icon name={level > 1 ? 'warning' : ICONS[code]} />
                <span>
                  {t.alerts[code]({
                    beast: session.beastName,
                    lean,
                    rises,
                    aboard,
                    person: nameOf(people[0] ?? subject),
                    count: people.length + buildings.length,
                    building:
                      buildings.length > 0
                        ? session.building(buildings[0]!)
                        : code === 'caps'
                          ? session.building(subject!)
                          : null,
                    missing,
                    worst: level > 2,
                    lift: code === 'no_lift' ? liftOf(subject) : 'gone',
                    awake,
                    fever,
                    edge,
                    hosts,
                    deep,
                    swims,
                    brief,
                  })}
                </span>
              </button>
            </li>
            {/* A line of its own, so that it can be left out where there is no room. */}
            {advises(alert, i === 0, remedy) && <li className="alert remedy">{remedy}</li>}
            {code === 'frost_near' && !burning && (
              <li>
                <BurnRoad narrow />
              </li>
            )}
          </Fragment>
        );
      })}
      {urgent && held}
      {saveError && (
        <li className="alert level-2">
          <Icon name="save" />
          <span>{t.saves.errors[saveError]}</span>
        </li>
      )}
    </ul>
  );
}

/** Good to know, and no worry: it stands below everything that has just happened. */
export const Asides = () => (
  <ul className="alerts">
    <Here />
    <Circle />
    <Sleep />
  </ul>
);
