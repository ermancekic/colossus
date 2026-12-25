import type { AlertCode, Hud } from '../../generated/types';
import type { Selection } from '../../game/view-state';
import { t } from '../../i18n';
import type { SaveError } from '../../save';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Icon, type IconName } from '../parts/Sprite';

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
  unmanned: 'people',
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
};

/** Worries about somebody, who can then be looked at. */
const PEOPLE: ReadonlySet<AlertCode> = new Set(['falling_behind', 'wounded', 'people_hungry', 'starving']);

const subjectOf = (code: AlertCode, id: number | null): Selection | null => {
  if (code.startsWith('beast_')) return { type: 'beast' };
  if (id === null) return null;
  if (code === 'fire' || code === 'unmanned') return { type: 'building', id };
  return PEOPLE.has(code) ? { type: 'resident', id } : null;
};

/** What has a card of its own below the belt. */
function shownElsewhere(code: AlertCode, { beast, war }: Hud): boolean {
  if (code === 'beast_angry') return beast.motion === 'bristling';
  // Whoever is still on the road is counted there. Whoever is among the houses is worth more than a number.
  if (code === 'attack') return war.aboard === 0;
  return code === 'fork_soon' || code === 'demand' || code === 'hounds';
}

/** The wish of the beast and what needs attention now, with what helps against it. */
export function Alerts({ most, saveError }: { most: number; saveError: SaveError | null }) {
  const { session, view } = useGame();
  const { alerts, lean, aboard } = useHud((hud) => ({
    alerts: hud.alerts.filter(({ code }) => !shownElsewhere(code, hud)).sort((a, b) => b.level - a.level),
    lean: Math.sign(hud.load.lean),
    aboard: hud.war.aboard,
  }));
  const wish = useHud(
    ({ beast }) =>
      beast.wish && { kind: beast.wish.wish, left: Math.ceil((beast.wish.left / beast.wish.total) * 40) * 25 },
  );
  const nameOf = (id: number | null) => (id === null ? null : (session.resident(id)?.name ?? null));
  return (
    <ul className="alerts">
      {wish && (
        <li className="alert wish" data-tip={t.hints.wish.text}>
          <Icon name="mood" />
          <span>{t.wishes[wish.kind]}</span>
          <Bar value={wish.left} label={t.wishes[wish.kind]} text={t.format.percent(wish.left)} />
        </li>
      )}
      {alerts.slice(0, most).map(({ code, level, subject }, i) => {
        const target = subjectOf(code, subject);
        return (
          <li key={code}>
            <button
              type="button"
              className={`alert level-${level}`}
              data-tip={t.remedies[code]}
              onClick={() => target && view.selection.set(target)}
            >
              <Icon name={level > 1 ? 'warning' : ICONS[code]} />
              <span>{t.alerts[code]({ beast: session.beastName, lean, aboard, person: nameOf(subject) })}</span>
              {i === 0 && level > 2 && <span className="remedy">{t.remedies[code]}</span>}
            </button>
          </li>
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
