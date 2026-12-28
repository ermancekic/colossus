import { useEffect, useRef, useState, type RefObject } from 'react';
import { scenes } from '../../assets/manifest';
import type { ChoiceHud, EncounterHud, Event, Gift } from '../../generated/types';
import { afterRunning } from '../../game/countdown';
import { GOODS, t } from '../../i18n';
import type { Tale, Whom } from '../../i18n/tales';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Icon, Sprite, type IconName } from '../parts/Sprite';
import { Listening, type Asked } from './keys';

export type Ended = Extract<Event, { ev: 'encounter_ends' }>;

/** A click that was on its way to the picture when the card came is no answer. */
const SETTLES_MS = 500;
/** The number of a digit that came too early lights up. */
const FLASH: Keyframe[] = [0, 1].map(() => ({ background: 'var(--gold)', color: 'var(--ink)', opacity: 1 }));
const FLASH_MS = 450;
const SHAKE: Keyframe[] = [0, -3, 3, -2, 2, 0].map((x) => ({ transform: `translateX(${x}px)`, easing: 'step-end' }));
const SHAKE_MS = 360;
/** A locked answer shakes its head, or only flickers where nothing should move. */
const shakeHead = (line: Element | undefined, calm: boolean) =>
  line?.animate(calm ? { opacity: [0.3, 1] } : SHAKE, SHAKE_MS);
/** So long the end can be read, while the game runs. */
const TOLD_MS = 22_000;

interface QuestionProps {
  encounter: EncounterHud;
  /** Where the digits find the answers for as long as the card can be read. */
  asked: RefObject<Asked | null>;
}

/** A painted scene, a few sentences, and what we can do about it. */
export function Question({ encounter: { kind, choices, dead, window: way, left }, asked }: QuestionProps) {
  const { session, view, act } = useGame();
  const since = useRef(0);
  const list = useRef<HTMLOListElement>(null);
  const bed = useHud(({ people }) => people.bed);
  /** The digits do not count yet. Their numbers are dim for so long. */
  const [deaf, setDeaf] = useState(true);
  useEffect(() => {
    since.current = performance.now();
    const listening = new Listening(since.current);
    let timer: ReturnType<typeof setTimeout>;
    const wait = () => {
      clearTimeout(timer);
      setDeaf(true);
      timer = setTimeout(() => setDeaf(false), listening.from - performance.now());
    };
    wait();
    asked.current = {
      press(choice) {
        const answer = session.hud.get().encounter?.choices[choice];
        const heard = listening.hear(performance.now(), !!answer?.blocked);
        const line = list.current?.children[choice];
        if (heard === 'locked') return void shakeHead(line, view.calm.get());
        wait();
        if (heard === 'swallowed') line?.querySelector('kbd')?.animate(FLASH, FLASH_MS);
        else if (answer) act({ do: 'decide', choice });
      },
    };
    return () => {
      clearTimeout(timer);
      asked.current = null;
    };
  }, [asked, act, session, view]);
  const tale = t.tales[kind];
  const asks = choices[0]?.life?.name;
  const whom = {
    dead: dead?.name ?? t.tale.somebody,
    leg: (dead?.leg ?? 0) + 1,
    friend: asks ?? t.tale.somebody,
    living: dead ? null : (asks ?? null),
  };
  return (
    <section className="panel tale" role="dialog" aria-label={tale.title}>
      <strong className="big">{tale.title}</strong>
      <Bar
        value={way}
        tone="cold"
        label={t.tale.passing}
        text={left === null ? t.tale.waits : t.tale.passes(t.format.span(left))}
      />
      <Sprite spec={scenes[kind]} className="scene" />
      <p>{tale.text(session.beastName, whom)}</p>
      <ol className={deaf ? 'answers deaf' : 'answers'} ref={list}>
        {choices.map((choice, i) => (
          <li key={i}>
            <button
              type="button"
              className="card answer"
              aria-disabled={choice.blocked !== null || undefined}
              onClick={({ currentTarget }) => {
                if (choice.blocked) shakeHead(currentTarget, view.calm.get());
                else if (performance.now() - since.current > SETTLES_MS) act({ do: 'decide', choice: i });
              }}
            >
              <kbd>{i + 1}</kbd>
              <strong>{labelOf(tale.choices[i]!, choice, whom)}</strong>
              {choice.blocked ? (
                <span className="lacking">{t.tale.blocked(choice.blocked, bed)}</span>
              ) : (
                <Terms choice={choice} beast={session.beastName} last={i === choices.length - 1} />
              )}
            </button>
          </li>
        ))}
      </ol>
    </section>
  );
}

const labelOf = (label: Tale['choices'][number], { life }: ChoiceHud, whom: Whom): string =>
  typeof label === 'string' ? label : label(life?.name ?? t.tale.somebody, whom);

/** More signs than this stand closer together, and in a small card they begin behind the name. */
const LONG = 5;

type Term = readonly [icon: IconName, value: string, tone: 'good' | 'bad' | '', name: string];

/** Price, chance and gain of an answer, each as a sign with a number. */
function Terms({ choice, beast, last }: { choice: ChoiceHud; beast: string; last: boolean }) {
  const { number, percent, span } = t.format;
  const terms: Term[] = [];
  GOODS.forEach((good, i) => {
    if (choice.cost[i]) terms.push([good, t.format.signed(-choice.cost[i]!), 'bad', t.goods[good]]);
    if (choice.goods[i]) terms.push([good, t.format.signed(choice.goods[i]!), 'good', t.goods[good]]);
  });
  const [fewest, most] = choice.people;
  if (most > 0)
    terms.push(['people_plus', fewest === most ? number(most) : `${fewest}\u2013${most}`, 'good', t.tale.join]);
  if (fewest < 0) terms.push(['people_minus', number(-fewest), 'bad', t.tale.leave]);
  terms.push(...feelings(choice));
  if (choice.wasted > 0) {
    const all = choice.goods.reduce((sum, amount) => sum + amount, 0);
    terms.push(['weight', t.tale.room(all - choice.wasted), 'bad', t.tale.noRoom]);
  }
  if (choice.stand > 0) terms.push(['rest', span(choice.stand), '', t.tale.stands]);
  if (choice.odds !== null) terms.push(['odds', percent(choice.odds), '', t.tale.odds]);
  for (const { gift, ticks, count } of choice.risks)
    terms.push([GIFTS[gift], t.tale.otherwise(t.tale.gifts[gift](span(ticks), count)), 'bad', t.tale.risk]);
  for (const { kind, count } of choice.foes) terms.push([kind, number(count), 'bad', t.war.foes(kind, count)]);
  if (choice.peril) terms.push(['warning', t.tale.perils[choice.peril](beast), 'bad', t.tale.perilAbout]);
  return <Signs terms={terms} nothing={last} />;
}

const GIFTS: Record<Gift, IconName> = {
  blades: 'blade',
  forge: 'blade',
  healer: 'herbs',
  truce: 'calm',
  fewer_foes: 'reaver',
  giants_help: 'horn',
  foresight: 'fork',
  shorter_way: 'way_short',
  calf: 'mood',
  quiet: 'ruins',
  noise: 'stir',
  names: 'book',
  nurse: 'herbs',
  relief: 'ill',
  cool: 'heat',
  bloom: 'bloom',
  feast: 'food',
  healed: 'health',
  beast_fed: 'satiety',
  dream: 'mood',
  tide: 'draft',
  chair: 'weight',
  swell: 'sea',
  lost: 'people_minus',
};
/** What nobody would call a gift. */
const DOUBTFUL: ReadonlySet<Gift> = new Set(['noise', 'bloom', 'dream', 'chair', 'swell', 'lost']);

/** What an answer, or its end, does to the people, the beast and the Frost, and what stays for later. */
function feelings(of: Pick<ChoiceHud, 'spirit' | 'mood' | 'health' | 'stamina' | 'red' | 'frost' | 'gifts'>): Term[] {
  const terms: Term[] = [];
  const change = (icon: IconName, name: string, permille: number, wanted = 1) =>
    permille !== 0 &&
    terms.push([icon, `${t.format.signed(permille / 10)}%`, permille * wanted > 0 ? 'good' : 'bad', name]);
  change('spirit', t.people.spirit, of.spirit);
  change('mood', t.beast.mood, of.mood);
  change('health', t.beast.health, of.health);
  change('stamina', t.beast.stamina, of.stamina);
  change('red', t.red.name, of.red, -1);
  if (of.frost !== 0) {
    const nearer = of.frost < 0;
    const time = t.format.span(Math.abs(of.frost));
    terms.push([nearer ? 'frost_gains' : 'frost_falls', time, nearer ? 'bad' : 'good', t.tale.frost(of.frost)]);
  }
  for (const { gift, ticks, count } of of.gifts)
    terms.push([
      GIFTS[gift],
      t.tale.gifts[gift](t.format.span(ticks), count),
      DOUBTFUL.has(gift) ? 'bad' : 'good',
      t.tale.later,
    ]);
  return terms;
}

function Signs({ terms, nothing }: { terms: readonly Term[]; nothing?: boolean }) {
  return (
    <span className={terms.length > LONG ? 'terms long' : 'terms'}>
      {terms.map(([icon, value, tone, name]) => (
        <span key={`${icon}${value}`} className={tone} data-tip={name}>
          <Icon name={icon} />
          <b aria-label={`${name} ${value}`}>{value}</b>
        </span>
      ))}
      {nothing && terms.length === 0 && <span className="soft">{t.tale.nothing}</span>}
    </span>
  );
}

/** The beast walks up to it and stands, hands are down there. It can still be called off. */
export function Busy() {
  const { act } = useGame();
  const busy = useHud(({ encounter }) => (encounter?.state === 'busy' ? encounter : null));
  if (!busy) return null;
  const { kind, choice, choices, arrives, busy: left } = busy;
  const { title } = t.tales[kind];
  return (
    <section className="panel strip" role="status" aria-label={title}>
      <Icon name="tale" />
      <strong>{title}</strong>
      {arrives > 0 ? (
        <span>{t.tale.arrives(t.format.span(arrives))}</span>
      ) : (
        <>
          <Bar
            value={(left * 1000) / Math.max(1, choices[choice ?? 0]!.stand)}
            tone="fair"
            label={t.tale.stands}
            text={t.format.span(left)}
          />
          <span>{t.format.span(left)}</span>
        </>
      )}
      <Button className="small" onClick={() => act({ do: 'decide', choice: choices.length - 1 })}>
        {t.tale.callOff}
      </Button>
    </section>
  );
}

/** What came of it. A click anywhere on it is enough. */
export function EncounterEnding({ ended, onClose }: { ended: Ended; onClose: () => void }) {
  const { session } = useGame();
  useEffect(() => afterRunning(session, TOLD_MS, onClose), [session, onClose]);
  const { kind, ending, joined, lost, goods, luck, whom } = ended;
  const terms: Term[] = GOODS.flatMap((good, i): Term[] =>
    goods[i] === 0 ? [] : [[good, t.format.signed(goods[i]!), goods[i]! > 0 ? 'good' : 'bad', t.goods[good]]],
  );
  if (joined.length > 0) terms.push(['people_plus', t.format.list(joined), 'good', t.tale.join]);
  if (lost.length > 0) terms.push(['people_minus', t.format.list(lost), 'bad', t.tale.gone]);
  terms.push(...feelings(ended));
  return (
    <section className="panel tale over" role="dialog" aria-label={t.tales[kind].title} onClick={onClose}>
      <strong className="big">{t.tales[kind].title}</strong>
      <Sprite spec={scenes[kind]} className="scene" />
      <p>
        {luck && <strong className={`luck ${luck}`}>{t.tale.luck[luck]}</strong>}
        {t.endings[ending]({ beast: session.beastName, joined, lost, whom })}
      </p>
      <div className="outcome">
        <Signs terms={terms} />
        <Button onClick={onClose}>{t.tale.goOn}</Button>
      </div>
    </section>
  );
}
