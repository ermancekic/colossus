import { useCallback, useEffect, useState } from 'react';
import { scenes } from '../../assets/manifest';
import type { ChoiceHud, EncounterHud, Event } from '../../generated/types';
import { GOODS, t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useGame } from '../game';
import { useSelect, useWindowEvent } from '../hooks';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Icon, Sprite, type IconName } from '../parts/Sprite';

type Ended = Extract<Event, { ev: 'encounter_ends' }>;

/** Whoever was about to press a number for the speed has not decided anything. */
const DEAF_MS = 900;
const TOLD_MS = 22_000;

/** What came of the last encounter, until it has been read. */
export function useEnding(session: GameSession, onRead: () => void): [Ended | null, () => void] {
  const [ended, setEnded] = useState<Ended | null>(null);
  const forget = useCallback(() => {
    setEnded(null);
    onRead();
  }, [onRead]);
  useEffect(
    () =>
      session.onEvents((events) => {
        const end = events.findLast((event) => event.ev === 'encounter_ends');
        // What we merely walked past is only worth a line among the messages.
        if (end && !end.by_itself) setEnded(end);
        else if (events.some(({ ev }) => ev === 'encounter_opens')) setEnded(null);
      }),
    [session],
  );
  useEffect(() => {
    if (!ended) return;
    const timer = setTimeout(forget, TOLD_MS);
    return () => clearTimeout(timer);
  }, [ended, forget]);
  return [ended, forget];
}

/** A painted scene, a few sentences, and what we can do about it. */
export function Encounter({ encounter }: { encounter: EncounterHud }) {
  return encounter.state === 'busy' ? <Busy encounter={encounter} /> : <Question encounter={encounter} />;
}

function Question({ encounter: { kind, choices, window: way, left } }: { encounter: EncounterHud }) {
  const { session, act } = useGame();
  const [deaf, setDeaf] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setDeaf(false), DEAF_MS);
    return () => clearTimeout(timer);
  }, []);
  const decide = (choice: number) => act({ do: 'decide', choice });
  // Before the keys of the play view, for which the same numbers mean the speed.
  useWindowEvent(
    'keydown',
    (event) => {
      const choice = Number(event.key) - 1;
      if (!(choice in choices) || event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (!deaf && !event.repeat) decide(choice);
    },
    { capture: true },
  );
  const tale = t.tales[kind];
  return (
    <section className="panel tale" role="dialog" aria-label={tale.title}>
      <Sprite spec={scenes[kind]} className="scene" />
      <div className="tale-words">
        <strong className="big">{tale.title}</strong>
        <p>{tale.text(session.beastName)}</p>
      </div>
      <ol className="answers">
        {choices.map((choice, i) => (
          <li key={i}>
            <button
              type="button"
              className="card answer"
              aria-disabled={choice.blocked !== null || undefined}
              onClick={choice.blocked ? undefined : () => decide(i)}
            >
              <kbd>{i + 1}</kbd>
              <strong>{labelOf(tale.choices[i]!, choice)}</strong>
              {choice.blocked ? (
                <span className="lacking">
                  {choice.blocked.why === 'no_effect' ? t.tale.notNow : t.rejects(choice.blocked)}
                </span>
              ) : (
                <Terms choice={choice} last={i === choices.length - 1} />
              )}
            </button>
          </li>
        ))}
      </ol>
      <Bar
        value={way}
        tone="cold"
        label={t.tale.passing}
        text={left === null ? t.tale.waits : t.tale.passes(t.format.duration(left))}
      />
    </section>
  );
}

const labelOf = (label: string | ((life: string) => string), { life }: ChoiceHud): string =>
  typeof label === 'string' ? label : label(life?.name ?? t.tale.somebody);

/** Price, chance and gain of an answer, each as a sign with a number. */
function Terms({ choice, last }: { choice: ChoiceHud; last: boolean }) {
  const { number, signed, percent, duration } = t.format;
  const terms: [IconName, string, 'good' | 'bad' | '', string][] = [];
  const change = (icon: IconName, name: string, permille: number, wanted = 1) =>
    permille !== 0 && terms.push([icon, `${signed(permille / 10)}%`, permille * wanted > 0 ? 'good' : 'bad', name]);
  GOODS.forEach((good, i) => {
    if (choice.cost[i]) terms.push([good, signed(-choice.cost[i]!), 'bad', t.goods[good]]);
    if (choice.goods[i]) terms.push([good, signed(choice.goods[i]!), 'good', t.goods[good]]);
  });
  const [fewest, most] = choice.people;
  if (most > 0)
    terms.push(['people_plus', fewest === most ? number(most) : `${fewest}\u2013${most}`, 'good', t.tale.join]);
  if (fewest < 0) terms.push(['people_minus', number(-fewest), 'bad', t.tale.leave]);
  change('spirit', t.people.spirit, choice.spirit);
  change('mood', t.beast.mood, choice.mood);
  change('health', t.beast.health, choice.health);
  change('stamina', t.beast.stamina, choice.stamina);
  change('red', t.red.name, choice.red, -1);
  if (choice.frost !== 0)
    terms.push([
      'frost',
      duration(Math.abs(choice.frost)),
      choice.frost > 0 ? 'good' : 'bad',
      t.tale.frost(choice.frost),
    ]);
  if (choice.stand > 0) terms.push(['rest', duration(choice.stand), '', t.tale.stands]);
  if (choice.odds !== null) terms.push(['odds', percent(choice.odds), '', t.tale.odds]);
  for (const { kind, count } of choice.foes) terms.push([kind, number(count), 'bad', t.war.foes(kind, count)]);
  return (
    <span className="terms">
      {terms.map(([icon, value, tone, name]) => (
        <span key={`${icon}${value}`} className={tone} data-tip={name}>
          <Icon name={icon} />
          <b aria-label={`${name} ${value}`}>{value}</b>
        </span>
      ))}
      {last && terms.length === 0 && <span className="soft">{t.tale.nothing}</span>}
    </span>
  );
}

/** The beast stands, hands are down there. It can still be called off. */
function Busy({ encounter: { kind, choices, busy } }: { encounter: EncounterHud }) {
  const { act } = useGame();
  const [whole] = useState(busy);
  return (
    <section className="panel busy-tale" role="status" aria-label={t.tales[kind].title}>
      <Icon name="tale" />
      <strong>{t.tales[kind].title}</strong>
      <Bar
        value={(busy * 1000) / Math.max(1, whole)}
        tone="fair"
        label={t.tale.stands}
        text={t.format.duration(busy)}
      />
      <span>{t.format.duration(busy)}</span>
      <Button className="small" onClick={() => act({ do: 'decide', choice: choices.length - 1 })}>
        {t.tale.callOff}
      </Button>
    </section>
  );
}

/** How it went. While there is fighting only the words, so that nothing is hidden. */
export function EncounterEnding({ ended, brief, onClose }: { ended: Ended; brief: boolean; onClose: () => void }) {
  const { session } = useGame();
  useWindowEvent(
    'keydown',
    (event) => {
      if (brief || (event.key !== 'Enter' && event.key !== 'Escape')) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      onClose();
    },
    { capture: true },
  );
  const { kind, ending, joined, lost, goods } = ended;
  const words = t.endings[ending]({ beast: session.beastName, joined, lost });
  if (brief) {
    return (
      <p className="panel tale-brief" role="status">
        {words}
      </p>
    );
  }
  return (
    <section className="panel tale" role="dialog" aria-label={t.tales[kind].title}>
      <Sprite spec={scenes[kind]} className="scene" />
      <div className="tale-words">
        <strong className="big">{t.tales[kind].title}</strong>
        <p>{words}</p>
      </div>
      <div className="outcome">
        <span className="terms">
          {GOODS.map(
            (good, i) =>
              goods[i] !== 0 && (
                <span key={good} className={goods[i]! > 0 ? 'good' : 'bad'}>
                  <Icon name={good} />
                  <b>{t.format.signed(goods[i]!)}</b>
                </span>
              ),
          )}
          {joined.length > 0 && (
            <span className="good">
              <Icon name="people_plus" />
              <b>{t.format.list(joined)}</b>
            </span>
          )}
          {lost.length > 0 && (
            <span className="bad">
              <Icon name="people_minus" />
              <b>{t.format.list(lost)}</b>
            </span>
          )}
        </span>
        <Button onClick={onClose}>{t.tale.goOn}</Button>
      </div>
    </section>
  );
}

/** The card that is due, if any. */
export const useEncounter = (session: GameSession): EncounterHud | null =>
  useSelect(session.hud, ({ encounter }) =>
    encounter?.state === 'open' || encounter?.state === 'busy' ? encounter : null,
  );
