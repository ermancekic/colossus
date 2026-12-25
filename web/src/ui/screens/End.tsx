import { red, ui } from '../../assets/manifest';
import type { Outcome } from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useSelect } from '../hooks';
import { Book } from '../parts/Book';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { Icon, Sprite, type IconName } from '../parts/Sprite';

interface EndProps {
  session: GameSession;
  onTravelOn: () => void;
  onNew: () => void;
  onHome: () => void;
}

const LEAVES = 3;

/** What became of the journey: one sentence, the leaves, the numbers, and everybody's name. */
export function End({ session, onTravelOn, onNew, onHome }: EndProps) {
  const outcome = useSelect(session.hud, (hud) => hud.outcome);
  if (!outcome) return null;
  const beast = session.beastName;
  const dark = outcome.kind === 'arrived_red';
  const arrived = outcome.kind === 'arrived' || dark;
  return (
    <Dialog title={headline(outcome, beast)} className={dark ? 'end-dialog dark' : 'end-dialog'}>
      <div className="pages">
        <div className="numbers">
          <div className="verdict-row">
            {dark ? (
              <Sprite spec={red.portrait} tag="calm" />
            ) : (
              <p className="leaves" role="img" aria-label={t.end.leaves(outcome.leaves)}>
                {Array.from({ length: LEAVES }, (_, i) => (
                  <Sprite key={i} spec={ui.leaf} tag={i < outcome.leaves ? 'on' : 'off'} />
                ))}
              </p>
            )}
            <p className="sentence">{sentence(outcome, beast)}</p>
            <strong className="big">{t.end.score(outcome.score)}</strong>
          </div>
          <dl className="facts">
            {facts(outcome).map(([icon, name, value]) => (
              <div key={name}>
                <Icon name={icon} />
                <dt>{name}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <Book names={outcome.record.book} deeds={outcome.record.tales} arrived={arrived} />
      </div>
      <div className="row centered">
        {arrived && (
          <Button icon="steady" className="large main" data-first tip={t.end.travelOnAbout} onClick={onTravelOn}>
            {t.end.travelOn}
          </Button>
        )}
        <Button
          icon="goal"
          className={arrived ? 'large' : 'large main'}
          data-first={!arrived || undefined}
          onClick={onNew}
        >
          {t.end.again}
        </Button>
        <Button icon="back" className="large" onClick={onHome}>
          {t.end.home}
        </Button>
      </div>
    </Dialog>
  );
}

function headline({ kind }: Outcome, beast: string): string {
  return kind === 'beast_died' ? t.end.headline.beast_died(beast) : t.end.headline[kind];
}

function sentence({ kind, leaves, people }: Outcome, beast: string): string {
  if (kind === 'beast_died') return t.end.beastDied(beast);
  if (kind === 'abandoned') return t.end.abandoned(beast);
  if (kind === 'arrived_red') return t.end.arrivedRed(beast, people);
  return t.end.arrived[Math.min(LEAVES, Math.max(1, leaves)) - 1]!(beast, people);
}

function facts({ ticks, record }: Outcome): [IconName, string, string][] {
  const { number, clock } = t.format;
  const names = t.end.facts;
  // What never happened is not worth a line, except for the losses.
  const some = (icon: IconName, name: string, count: number): [IconName, string, string][] =>
    count > 0 ? [[icon, name, number(count)]] : [];
  return [
    ['play', names.time, clock(ticks)],
    ['length', names.distance, t.end.steps(record.distance)],
    ['people_plus', names.joined, number(record.joined)],
    ['people_minus', names.peopleLost, number(record.people_lost)],
    ...some('grave', names.buried, record.buried),
    ...some('blade', names.slain, record.foes_slain),
    ...some('bleed', names.bled, record.bled),
    ...some('altar', names.offered, record.offered),
    ...some('skull', names.devoured, record.devoured),
    ['build', names.built, number(record.built)],
    ...some('demolish', names.buildingsLost, record.buildings_lost),
    ['weight', names.gathered, number(record.gathered.reduce((sum, amount) => sum + amount, 0))],
    ...some('mood', names.wishes, record.wishes_granted),
    ...some('warning', names.shakes, record.shakes),
  ];
}
