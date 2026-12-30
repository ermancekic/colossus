/**
 * Everything that wants something from us, told in the same way: a sign, a few
 * words, and what helps. All of it stands as signs below the beast, see
 * Signs.tsx. One of them at a time speaks below the belt, see Voice.tsx.
 */
import { useCallback, useRef } from 'react';
import type { Pointed, Selection } from '../../game/view-state';
import type { Alert, AlertCode, Hud } from '../../generated/types';
import { GOODS, t, type LiftState } from '../../i18n';
import type { SaveError } from '../../save';
import { useGame, useHud } from '../game';
import type { IconName } from '../parts/Sprite';
import { isStill } from './danger';
import type { Detail } from './details';
import { factsOf, isDark, isRestful, placeOf } from './dunes';
import { sleepLine } from './hour';
import { adviceOf, isHush } from './Hush';
import { invaderIds } from './tables';
import { deepOf, isWading } from './tide';
import { isUnfought } from './War';
import { weatherLine } from './Weather';
import { edgeOf, onlyHosts, woodOf } from './wood';
import { byWeight, isStormy, weatherWorry, weightOf, type Worry } from './worries';

export interface Told {
  /** What it is about. Two with the same one are the same thing. */
  readonly key: string;
  /** 0: good to know, 1: can wait, 2: soon, 3: now. */
  readonly level: number;
  readonly icon: IconName;
  readonly text: string;
  /** One line of it, for the middle of a fight. */
  readonly brief: string;
  /** What helps. */
  readonly remedy: string | null;
  /** What else there is to know for whoever asks. */
  readonly about?: string;
  /** Beside its sign: how long, or how many. */
  readonly mark?: string | null;
  /** How much of its patience is left, or how far its wish has come, permille. */
  readonly bar?: { readonly value: number; readonly granted: boolean };
  /** It goes on speaking for as long as it lasts, because there is little time or something else to be done every moment. */
  readonly stays?: boolean;
  readonly onShow?: () => void;
}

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
  stores_full: 'loot',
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

/** With these there is something else to be done every moment, or a time runs out. The others are said once, and then their sign is enough. */
const STAYS: ReadonlySet<Worry['code']> = new Set<Worry['code']>([
  'chained',
  'deep',
  'edge',
  'frost_near',
  'heat',
  'stirring',
  'swims',
  'trapped',
  'weather',
]);

/** What has a card, a chip or a line of its own below the belt. */
function shownElsewhere(code: AlertCode, hud: Hud): boolean {
  // Whoever is still on the road or on a rope is counted there. Whoever is among the houses is worth more than a number,
  // unless that line knows something better than to fight them.
  if (code === 'attack') return hud.war.aboard === 0 || isUnfought(hud);
  // The line about them says that they are awake, how many there are, and what helps.
  if (code === 'stirring') return isHush(hud) && !!hud.land?.awake;
  // It is not weariness that keeps it down, or a rest right here would be a mistake.
  if (code === 'beast_tired')
    return (hud.land?.gauge === 'heat' && hud.land.awake) || hud.alerts.some((other) => other.code === 'trapped');
  // Its own card says that the beast is angry, and why.
  return ['fork_soon', 'demand', 'hounds', 'beast_angry'].includes(code);
}

/** All worries, the most pressing first. */
export const worriesOf = (hud: Hud): readonly Worry[] =>
  [...hud.alerts.filter(({ code }) => !shownElsewhere(code, hud)), ...weatherWorry(hud)].sort(byWeight);

/** Something runs out of time. Whoever takes the first steps hears of that before the next of them. */
export const isPressing = (hud: Hud): boolean => worriesOf(hud).some(({ code, level }) => level > 1 && STAYS.has(code));

/** A wish has its time. What is worse than soon comes before it, and nothing else. */
const WISH = 2.8;
const HURRY = 0.3;
/** Somebody sits in a basket, or this is the wrong place to rest. */
const PRESSES = 2.4;

/** Everything there is to tell, the most pressing first. */
export function useTold(saveError: SaveError | null, onOpen: (detail: Detail) => void): readonly Told[] {
  const { session, view, act } = useGame();
  const alerts = useHud(worriesOf);
  const facts = useHud((hud) => {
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
  const weather = useHud(weatherLine);
  const here = useHud(placeOf);
  const circle = useHud((hud) => {
    const { sky, beast, land } = hud;
    const stands = isStill(beast);
    // Whoever stops before the edge of the wood loses somebody there, and in a deep the waves find us.
    const may = (stands || isRestful(hud)) && !woodOf({ land })?.edge && !isWading(hud);
    return sky.circle !== null && may ? { left: t.format.span(sky.circle), stands } : null;
  });
  const sleep = useHud(sleepLine);
  const point = (at: Pointed) => {
    view.hint.set(at);
    setTimeout(() => view.hint.get() === at && view.hint.set(null), POINTS_MS);
  };
  /** Whom the last click has shown, so that the next one shows somebody else. */
  const shown = useRef(-1);
  const show = useCallback(
    ({ code, subject, people, buildings }: Alert) => {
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
    },
    [session, view, onOpen],
  );

  const { rises, awake, edge, hosts, deep, swims, fever, wades, dunes, still, dark, bracing } = facts;
  const nameOf = (id: number | null) => (id === null ? null : (session.resident(id)?.name ?? null));
  const liftOf = (id: number | null): LiftState => {
    const lift = id === null ? null : session.building(id);
    if (!lift) return 'gone';
    if (lift.improving) return 'improving';
    return lift.progress < 1000 ? 'unfinished' : 'broken';
  };
  const remedyOf = ({ code, level, subject, buildings }: Alert): string | null => {
    const { armed, shakes, larder, grazes, listening, lull, helps, bed, cured, lasts, tears, rope, restful } = facts;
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
      return [rises === 0 && t.unchain({ lasts, tears }), t.unchainHands].filter(Boolean).join(' ');
    // In a deep and while the wood calls a stop is the one mistake.
    if (rises === 0 && code === 'beast_tired' && (wades || edge?.calls === null)) return t.tiredOnTheWay;
    if (rises === 0) return code === 'beast_tired' && dunes && !restful ? t.gauges.heat.tired(dunes) : t.remedies[code];
    // While it lies there no advice may ask for a step.
    if (code === 'beast_tired' || code === 'frost_near') return t.raise(helps);
    return t.remediesLying[code] ?? t.remedies[code];
  };
  const worryOf = (alert: Alert): Told => {
    const { code, level, subject, people, buildings, missing } = alert;
    const words = (brief: boolean) =>
      t.alerts[code]({
        beast: session.beastName,
        lean: facts.lean,
        rises,
        aboard: facts.aboard,
        person: nameOf(people[0] ?? subject),
        count: people.length + buildings.length,
        building:
          buildings.length > 0 ? session.building(buildings[0]!) : code === 'caps' ? session.building(subject!) : null,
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
      });
    const count = people.length + buildings.length;
    return {
      key: code,
      level,
      icon: ICONS[code],
      text: words(false),
      brief: words(true),
      remedy: remedyOf(alert),
      about: code === 'deep' && deep ? t.gauges.draft.worry.costs(deep) : undefined,
      mark:
        code === 'beast_tired' && rises > 0
          ? t.format.span(rises)
          : code === 'deep'
            ? deep?.time
            : code === 'edge'
              ? edge?.calls
              : code === 'swims'
                ? swims
                : count > 1
                  ? t.format.number(count)
                  : null,
      stays: STAYS.has(code) || rises > 0,
      onShow: () => show(alert),
    };
  };

  const told: (Told & { weight: number })[] = [];
  const add = (weight: number, one: Omit<Told, 'brief'> & { brief?: string }) =>
    told.push({ ...one, brief: one.brief ?? one.text, weight });
  for (const alert of alerts) {
    // Of two that are equally bad the one that runs out of time comes first.
    const presses = alert.level === 2 && STAYS.has(alert.code) ? HURRY : 0;
    if (alert.code !== 'weather') add(weightOf(alert) + presses, worryOf(alert));
    else if (weather)
      add(weightOf(alert), {
        key: `${alert.code} ${weather.kind}`,
        level: alert.level,
        icon: weather.kind,
        text: weather.text,
        remedy: weather.advice,
        about: weather.about,
        mark: weather.left,
        stays: true,
      });
  }
  if (wish)
    add(WISH, {
      key: `wish ${wish.kind}`,
      level: 2,
      icon: 'mood',
      text: wish.granted > 0 ? t.wishGranted : t.wishes[wish.kind],
      remedy: t.wishHelp[wish.kind],
      bar: { value: wish.granted || wish.left, granted: wish.granted > 0 },
      stays: true,
    });
  if (facts.taken.length > 0)
    add(PRESSES, {
      key: 'taken',
      level: 2,
      icon: 'old_heron',
      text: t.gauges.draft.basket(t.format.list(facts.taken), facts.taken.length, facts.reaches),
      remedy: null,
      stays: true,
    });
  if (here) {
    const { icon, text, about, wrong, does } = here;
    // Where there is something to do right now that is worth a word. Otherwise it is only good to know.
    const matters = !!wrong || !!does;
    add(matters ? PRESSES : 0.5, {
      key: 'here',
      level: matters ? 2 : 0,
      icon,
      text,
      remedy: null,
      about,
      stays: true,
      onShow: does && (() => act(does)),
    });
  }
  // In a storm and at the edge of the wood a line of their own says so.
  if (bracing && !facts.stormy && !wades && !(edge && edge.calls === null))
    add(1.8, {
      key: 'held',
      level: 1,
      icon: 'brace',
      text: t.beast.allHold,
      remedy: null,
      onShow: () => act({ do: 'brace', on: false }),
    });
  if (saveError) add(2.2, { key: 'save', level: 2, icon: 'save', text: t.saves.errors[saveError], remedy: null });
  if (circle) {
    const { ask, gathers } = t.hours.circle;
    add(0.4, {
      key: 'circle',
      level: 0,
      icon: 'spirit',
      text: circle.stands ? gathers(circle.left) : ask,
      remedy: null,
      about: t.hours.circleAbout,
      mark: circle.stands ? circle.left : null,
    });
  }
  if (sleep) add(0.3, { key: 'sleep', level: 0, icon: 'rest', text: sleep, remedy: null, about: t.hours.sleep.about });
  return told.sort((a, b) => b.weight - a.weight);
}
