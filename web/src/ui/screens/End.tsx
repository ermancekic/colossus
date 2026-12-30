import { useEffect, useState } from 'react';
import { red, sites, ui } from '../../assets/manifest';
import type { Merit, Outcome } from '../../generated/types';
import { t } from '../../i18n';
import { saves, type SaveEntry, type SaveError } from '../../save';
import type { GameSession } from '../../sim/contract';
import { useSelect } from '../hooks';
import { Book } from '../parts/Book';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { SaveFailed } from '../parts/SaveFailed';
import { Icon, Sprite, type IconName } from '../parts/Sprite';
import { housesWithNames } from '../play/tables';
import { farthest } from '../settings';

interface EndProps {
  session: GameSession;
  onTravelOn: () => void;
  onTakeUp: (session: GameSession) => void;
  onNew: () => void;
  onHome: () => void;
}

const LEAVES = 3;
/** From this stage on the page is dark, however it ended. */
const RED = 2;

/** What became of the journey: how it came to this, what it was worth, and everybody's name. */
export function End({ session, onTravelOn, onTakeUp, onNew, onHome }: EndProps) {
  const outcome = useSelect(session.hud, (hud) => hud.outcome);
  const leg = useSelect(session.hud, (hud) => hud.route.leg);
  const trail = useTrail(session);
  const [failed, setFailed] = useState<SaveError | null>(null);
  if (!outcome) return null;
  const beast = session.beastName;
  const arrived = outcome.kind === 'arrived' || outcome.kind === 'arrived_red';
  /** Whoever has been here before us, and turned around for us. */
  const old = outcome.record.book.find(({ id, fate }) => !fate && session.resident(id)?.origin === 'wrong_direction');
  const dark = outcome.stage >= RED;
  const takeUp = async (entry: SaveEntry) => {
    // Before anything else is played, so that this end keeps its place in the list.
    await saves.autosave(session);
    const result = await saves.load(entry.id);
    if (result.ok) onTakeUp(result.value);
    else setFailed(result.error);
  };
  const ways = (
    <div className="row wrap centered">
      {arrived && (
        <Button icon="steady" className="large main on-again" tip={t.end.travelOnAbout} onClick={onTravelOn}>
          <span>
            {t.end.travelOn}
            <small>{t.end.harder}</small>
          </span>
        </Button>
      )}
      {!arrived &&
        trail.map((entry, i) => (
          <Button
            key={entry.id}
            icon={i === 0 ? 'steady' : undefined}
            className={i === 0 ? 'large main' : 'large'}
            tip={`${entry.stretch === undefined ? entry.name : t.saves.start(entry.leg + 1)}\n${t.people.count(entry.people)}, ${t.format.clock(entry.tick)}`}
            onClick={() => void takeUp(entry)}
          >
            {i === 0 ? t.end.takeUp(entry.leg + 1) : t.end.orAt(entry.leg + 1)}
          </Button>
        ))}
      <Button icon="goal" className="large" onClick={onNew}>
        {t.end.again}
      </Button>
      <Button icon="back" className="large" onClick={onHome}>
        {t.end.home}
      </Button>
      {failed && <SaveFailed error={failed} />}
    </div>
  );
  return (
    <Dialog
      title={headline(outcome, beast)}
      className={`end-dialog ${dark ? 'dark' : arrived ? '' : 'lost'}`}
      sound="ui/page"
      unasked
    >
      {/* Whoever has lost sees first how little was missing, and right below that the way back onto the road. */}
      {!arrived && <Road session={session} />}
      {!arrived && ways}
      <div className="pages">
        <div className="numbers">
          <div className="verdict-row">
            {arrived && !dark ? (
              <p className="leaves" role="img" aria-label={t.end.leaves(outcome.leaves)}>
                {Array.from({ length: LEAVES }, (_, i) => (
                  <Sprite key={i} spec={ui.leaf} tag={i < outcome.leaves ? 'on' : 'off'} />
                ))}
              </p>
            ) : (
              <Sprite spec={dark ? red.portrait : ui.portrait} tag={outcome.kind === 'beast_died' ? 'blink' : 'calm'} />
            )}
            {t.end.story(outcome, beast, leg + 1, housesWithNames(session)).map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
            {arrived && old && <p>{t.end.returned(t.book.name(old))}</p>}
            {!dark && outcome.next_leaf > 0 && <p className="soft">{t.end.nextLeaf(outcome.next_leaf)}</p>}
          </div>
          {!arrived && <p className="help">{t.end.help(outcome)}</p>}
          <strong className="big">{t.end.score(outcome.score)}</strong>
          <Table
            rows={outcome.tally.map(({ merit, count, points }) => [
              MERITS[merit],
              t.end.merits[merit](t.end.counts[merit](count), beast),
              `+${t.format.number(points)}`,
            ])}
          />
          <h3>{t.end.onTheWay}</h3>
          <Table rows={facts(outcome)} />
        </div>
        <Book
          names={outcome.record.book}
          carried={outcome.record.carried}
          deeds={outcome.record.tales}
          calves={outcome.record.calves ?? []}
          arrived={arrived}
        />
      </div>
      {arrived && ways}
    </Dialog>
  );
}

/** Closer to the best journey so far than this is the same place, permille. */
const SAME_PLACE = 15;

/** The whole road once more: where it ended, how far the best journey before this one came, and what was missing. */
function Road({ session }: { session: GameSession }) {
  const { route } = session.hud.get();
  const { leg, legs, leg_length, leg_left, journey_ticks } = route;
  const come = Math.round(((leg + 1 - leg_left / Math.max(1, leg_length)) * 1000) / legs);
  // Before this one is written down as well.
  const [best] = useState(farthest.get);
  useEffect(() => farthest.update((before) => Math.max(before, come)), [come]);
  const { percent, span } = t.format;
  const at = (permille: number) => ({ left: `${permille / 10}%` });
  return (
    <figure className="road-end" role="img" aria-label={t.end.road.came(percent(come))}>
      <div className="cloth">
        <Sprite spec={ui.band} tag="left" />
        <Sprite spec={ui.band} tag="middle" className="fill" />
        <Sprite spec={ui.band} tag="right" />
      </div>
      <div className="road-marks">
        <i className="road-behind" style={{ width: `${come / 10}%` }} />
        {Array.from({ length: legs - 1 }, (_, i) => (
          <i key={i} className="road-notch" style={at(((i + 1) * 1000) / legs)} />
        ))}
        {best > come + SAME_PLACE && best < 1000 && (
          <span className="road-best" style={at(best)} data-tip={t.end.road.best(percent(best))}>
            <Sprite spec={sites.mark} tag="wave" />
          </span>
        )}
        <Sprite spec={ui.walker} tag="walk" className="road-beast" style={at(come)} />
        <span className="road-goal">
          <Sprite spec={ui.medal} tag="plain" />
          <Icon name="goal" />
        </span>
      </div>
      <figcaption>
        <strong>{t.end.road.missing(span(journey_ticks))}</strong>
        {best > 0 && come > best + SAME_PLACE && <span> {t.end.road.record}</span>}
      </figcaption>
    </figure>
  );
}

/** Where a lost journey can be taken up again, the latest stretch first. */
function useTrail(session: GameSession): readonly SaveEntry[] {
  const [trail, setTrail] = useState<readonly SaveEntry[]>([]);
  useEffect(() => {
    let current = true;
    void saves.trail(session).then((result) => {
      if (current && result.ok) setTrail(result.value);
    });
    return () => void (current = false);
  }, [session]);
  return trail;
}

function headline({ kind }: Outcome, beast: string): string {
  return kind === 'beast_died' ? t.end.headline.beast_died(beast) : t.end.headline[kind];
}

type Row = readonly [icon: IconName, name: string, value: string];

function Table({ rows }: { rows: readonly Row[] }) {
  return (
    <dl className="facts">
      {rows.map(([icon, name, value]) => (
        <div key={name}>
          <Icon name={icon} />
          <dt>{name}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

const MERITS: Record<Merit, IconName> = {
  stretches: 'length',
  people: 'people',
  beast: 'health',
  town: 'build',
  goods: 'weight',
  lead: 'frost',
  encounters: 'tale',
  wishes: 'mood',
  raids: 'reaver',
  wyrm: 'wyrm',
  earlier: 'goal',
};

/** What gives no points but belongs to the story. */
function facts({ ticks, record }: Outcome): Row[] {
  const { number, clock } = t.format;
  const names = t.end.facts;
  // What never happened is not worth a line, except for the losses.
  const some = (icon: IconName, name: string, count: number): Row[] => (count > 0 ? [[icon, name, number(count)]] : []);
  return [
    ['play', names.time, clock(ticks)],
    ['length', names.distance, t.end.steps(record.distance)],
    ['people_plus', names.joined, number(record.joined)],
    ['people_minus', names.peopleLost, number(record.people_lost)],
    ...some('grave', names.buried, record.buried),
    ...some('blade', names.slain, record.foes_slain),
    ...some('hound', names.hounds, record.hounds_crushed),
    ...some('bleed', names.bled, record.bled),
    ...some('goad', names.goaded, record.goaded),
    ...some('altar', names.offered, record.offered),
    ...some('skull', names.devoured, record.devoured),
    ['build', names.built, number(record.built)],
    ...some('demolish', names.buildingsLost, record.buildings_lost),
    ['weight', names.gathered, number(record.gathered.reduce((sum, amount) => sum + amount, 0))],
    ...some('warning', names.shakes, record.shakes),
  ];
}
