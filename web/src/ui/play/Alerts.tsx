import { Fragment, useRef } from 'react';
import type { Alert, AlertCode, Hud } from '../../generated/types';
import type { Selection } from '../../game/view-state';
import { t } from '../../i18n';
import type { SaveError } from '../../save';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Icon, type IconName } from '../parts/Sprite';
import { BurnRoad } from './BurnRoad';
import type { Detail } from './details';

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
};

/** Worries that a list helps to end. */
const LISTS: Partial<Record<AlertCode, Detail>> = {
  stores_full: 'stores',
  overloaded: 'stores',
  food_low: 'stores',
  no_builders: 'people',
};

/** What has a card, a chip or a line of its own below the belt. */
function shownElsewhere(code: AlertCode, { war }: Hud): boolean {
  // Whoever is still on the road or on a rope is counted there. Whoever is among the houses is worth more than a number.
  if (code === 'attack') return war.aboard === 0;
  // Its own card says that the beast is angry, and why.
  return ['fork_soon', 'demand', 'hounds', 'beast_angry'].includes(code);
}

/** The Frost is never pushed out of the list: whoever does not see it rests, and freezes. */
const weightOf = ({ code, level }: Alert) => (code === 'frost_near' ? 4 : level);

/** The most pressing worries. */
export const useAlerts = (most: number): readonly Alert[] =>
  useHud((hud) =>
    hud.alerts
      .filter(({ code }) => !shownElsewhere(code, hud))
      .sort((a, b) => weightOf(b) - weightOf(a))
      .slice(0, most),
  );

interface AlertsProps {
  alerts: readonly Alert[];
  saveError: SaveError | null;
  onOpen: (detail: Detail) => void;
}

/** The wish of the beast and what needs attention now, with what helps against it. A click leads there. */
export function Alerts({ alerts, saveError, onOpen }: AlertsProps) {
  const { session, view, act } = useGame();
  const { lean, aboard, armed, shakes, bracing, rises, helps } = useHud(({ load, war, beast }) => ({
    lean: Math.sign(load.lean),
    aboard: war.aboard,
    armed: war.arms,
    shakes: war.blows.shake_off === 0,
    bracing: beast.bracing,
    /** Ticks until it gets up again, 0 unless it lies there worn out. */
    rises: beast.motion === 'exhausted' ? Math.ceil(beast.motion_left / 10) * 10 : 0,
    helps: beast.helps,
  }));
  const wish = useHud(
    ({ beast }) =>
      beast.wish && {
        kind: beast.wish.wish,
        left: Math.ceil((beast.wish.left / beast.wish.total) * 40) * 25,
        granted: beast.wish.granted,
      },
  );
  /** Whom the last click has shown, so that the next one shows somebody else. */
  const shown = useRef(-1);
  const show = ({ code, subject, people, buildings }: Alert) => {
    const list = LISTS[code];
    if (list) return onOpen(list);
    const next = (ids: readonly number[]) => (shown.current = ids[(ids.indexOf(shown.current) + 1) % ids.length]!);
    let target: Selection | null = null;
    if (code.startsWith('beast_')) target = { type: 'beast' };
    else if (people.length > 0) target = { type: 'resident', id: next(people) };
    else if (buildings.length > 0) target = { type: 'building', id: next(buildings) };
    else if (code === 'fire' && subject !== null) target = { type: 'building', id: subject };
    if (target) view.selection.set(target);
  };
  const nameOf = (id: number | null) => (id === null ? null : (session.resident(id)?.name ?? null));
  const remedyOf = (code: AlertCode) => {
    if (code === 'attack') return t.war.remedy(armed, shakes);
    return code === 'beast_tired' && rises > 0 ? t.raise(helps) : t.remedies[code];
  };
  return (
    <ul className="alerts">
      {bracing && (
        <li>
          <button type="button" className="alert level-2" onClick={() => act({ do: 'brace', on: false })}>
            <Icon name="brace" />
            <span>{t.beast.allHold}</span>
          </button>
        </li>
      )}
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
      {alerts.map((alert, i) => {
        const { code, level, subject, people, buildings, missing } = alert;
        const remedy = remedyOf(code);
        return (
          <Fragment key={code}>
            <li>
              <button type="button" className={`alert level-${level}`} data-tip={remedy} onClick={() => show(alert)}>
                <Icon name={level > 1 ? 'warning' : ICONS[code]} />
                <span>
                  {t.alerts[code]({
                    beast: session.beastName,
                    lean,
                    rises,
                    aboard,
                    person: nameOf(people[0] ?? subject),
                    count: people.length + buildings.length,
                    building: buildings.length > 0 ? (session.building(buildings[0]!)?.kind ?? null) : null,
                    missing,
                  })}
                </span>
              </button>
            </li>
            {/* A line of its own, so that it can be left out where there is no room. Nobody guesses what tears a chain. */}
            {((i === 0 && level > 2) || code === 'chained') && remedy && <li className="alert remedy">{remedy}</li>}
            {code === 'frost_near' && (
              <li>
                <BurnRoad narrow />
              </li>
            )}
          </Fragment>
        );
      })}
      {saveError && (
        <li className="alert level-2">
          <Icon name="save" />
          <span>{t.saves.errors[saveError]}</span>
        </li>
      )}
    </ul>
  );
}
