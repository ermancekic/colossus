import { Fragment, useEffect, useMemo, useState, type ReactNode } from 'react';
import type {
  BuildingInfo,
  Hindrance,
  IllInfo,
  Job,
  Person,
  RagInfo,
  ResidentInfo,
  SiteInfo,
  BloomInfo,
  CapInfo,
} from '../../generated/types';
import type { Selection } from '../../game/view-state';
import { GOODS, t } from '../../i18n';
import type { Readable } from '../../sim/contract';
import { clothesOf } from '../art';
import { useGame, useHud } from '../game';
import { useReadable, useUnfolding } from '../hooks';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Icon, Sprite, type IconName } from '../parts/Sprite';
import { SiteToken, amountOf } from './Belt';
import { Reasons } from './BeastCard';
import { BuildingPicture } from './BuildBar';
import { BurnRoad } from './BurnRoad';
import { DeedList } from './Deeds';
import { usePanelFocus } from './focus';
import { Improve } from './Improve';
import type { Entry } from './messages';
import { reasonsOf, temperOf } from './mood';
import { lookOf, prospectOf } from './prospect';
import { buildingIds, NOTABLE_TOLL, NOTABLE_WEAKNESS, residentIds, specOf, whyNobodyGoes } from './tables';

/** Overviews that are not about one thing in the world. */
export type Detail = 'stores' | 'people' | 'log';

interface DetailPanelProps {
  detail: Detail | null;
  /** All that has been told so far. */
  log: Readable<readonly Entry[]>;
  /** To the page about it in the field guide. */
  onLookUp: () => void;
  onClose: () => void;
}

/** The panel at the right: whatever is selected, or an overview. */
export function DetailPanel({ detail, log, onLookUp, onClose }: DetailPanelProps) {
  const { session, view } = useGame();
  const selection = useReadable(view.selection);
  const hud = useReadable(session.hud);
  const content = useMemo(() => {
    // Read anew with every summary, because everything in here changes while the game runs.
    void hud;
    return selection ? describe(selection) : null;

    function describe(target: Selection): ReactNode {
      switch (target.type) {
        case 'beast':
          return <BeastDetail />;
        case 'building': {
          const info = session.building(target.id);
          return info && <BuildingDetail key={target.id} info={info} />;
        }
        case 'resident': {
          const info = session.resident(target.id);
          return info && <ResidentDetail info={info} />;
        }
        case 'site': {
          const info = session.site(target.id);
          return info && <SiteDetail info={info} />;
        }
      }
    }
  }, [session, hud, selection]);
  // What was selected is gone. Otherwise Esc would first close a panel nobody sees.
  const gone = selection !== null && content === null;
  useEffect(() => {
    if (gone) view.selection.set(null);
  }, [gone, view]);
  const overviews: Record<Detail, () => ReactNode> = {
    stores: () => <StoresDetail />,
    people: () => <PeopleDetail />,
    log: () => <LogDetail log={log} />,
  };
  const shown = content ?? (detail && overviews[detail]());
  if (!shown) return null;
  const what = selection ? `${selection.type}${'id' in selection ? selection.id : ''}` : detail;
  return (
    <Frame what={what} onLookUp={content ? onLookUp : null} onClose={onClose}>
      {shown}
    </Frame>
  );
}

interface FrameProps {
  what: string | null;
  /** An overview has no page. */
  onLookUp: (() => void) | null;
  onClose: () => void;
  children: ReactNode;
}

function Frame({ what, onLookUp, onClose, children }: FrameProps) {
  useUnfolding();
  const panel = usePanelFocus<HTMLElement>(what);
  return (
    <aside className="panel detail" ref={panel} tabIndex={-1}>
      <div className="detail-body">{children}</div>
      {/* Last, so that the keyboard reaches what matters first. */}
      {onLookUp && <Button icon="help" className="small corner look-up" tip={t.guide.lookUp} onClick={onLookUp} />}
      <Button icon="close" className="small corner" tip={`${t.common.close} (Esc)`} onClick={onClose} />
    </aside>
  );
}

// ------------------------------------------------------------- pieces

function Title({ picture, name, children }: { picture: ReactNode; name: string; children?: ReactNode }) {
  return (
    <header className="detail-title">
      <span className="detail-picture">{picture}</span>
      <span>
        <strong>{name}</strong>
        {children}
      </span>
    </header>
  );
}

function Value({ name, value, about, tone }: { name: string; value: number; about?: string; tone?: 'poor' }) {
  const text = t.format.percent(value);
  return (
    <div className="line" data-tip={about && `${name}\n${about}`}>
      <span>{name}</span>
      <Bar value={value} label={name} text={text} tone={tone} />
      <span className="number">{text}</span>
    </div>
  );
}

function People({ list }: { list: readonly Person[] }) {
  const { view } = useGame();
  return (
    <span className="names">
      {list.map((person) => (
        <button
          key={person.id}
          type="button"
          className="link"
          onClick={() => view.selection.set({ type: 'resident', id: person.id })}
        >
          {person.name}
        </button>
      ))}
    </span>
  );
}

// ----------------------------------------------------------------- log

/** What has happened, the latest first. A click shows whom or what it was about. */
function LogDetail({ log }: { log: Readable<readonly Entry[]> }) {
  const { view } = useGame();
  const entries = useReadable(log);
  return (
    <>
      <strong>{t.log.title}</strong>
      {entries.length === 0 && <p className="soft">{t.log.nothing}</p>}
      <ol className="log">
        {entries.map(({ key, tick, icon, tone, text, about }) => {
          const line = (
            <>
              <Icon name={icon} />
              <span>
                <span className="soft">{t.format.clock(tick)}</span> {text}
              </span>
            </>
          );
          return (
            <li key={key} className={tone}>
              {about ? (
                <button type="button" onClick={() => view.selection.set(about)}>
                  {line}
                </button>
              ) : (
                line
              )}
            </li>
          );
        })}
      </ol>
    </>
  );
}

// ------------------------------------------------------------ building

function BuildingDetail({ info }: { info: BuildingInfo }) {
  const { session, view, act } = useGame();
  const [sure, setSure] = useState(false);
  // A building site tells what it is going to be.
  const better = info.grade > 0 || info.improving;
  const spec = specOf(session.catalog, info.kind, better);
  const { effect } = (better && t.improve.better[info.kind]) || { effect: t.effects[info.kind] };
  /** Whoever looks at the button sees what would become of it. */
  const grade = useReadable(view.improving) === info.id ? 1 : info.grade;
  const book = session.book();
  const namesake = info.name === null ? undefined : book.find((named) => named.name === info.name);
  const setWorkers = (count: number) => act({ do: 'set_workers', building: info.id, count });
  const refund = t.format.goods(info.refund, t.goods);
  const holds = info.stored.some((amount) => amount > 0);
  return (
    <>
      <Title picture={<BuildingPicture kind={info.kind} grade={grade} />} name={t.called(info)}>
        <span className="soft">{info.improving ? t.building.becomes(info.kind) : t.building.weight(info.weight)}</span>
      </Title>
      {info.kind !== 'altar' && <p>{effect(spec)}</p>}
      {/* While somebody is ill this comes first, also where the card is longer than the window. */}
      {info.rag && <Rag building={info.id} rag={info.rag} />}
      {info.cap && <Roof building={info.id} cap={info.cap} />}
      {namesake?.fate && <p className="soft">{t.building.memory(namesake.name, t.book.fate(namesake, book))}</p>}
      {/* A building site is no trouble: its progress stands below. And where all is well nobody has to be told. */}
      {info.trouble && info.trouble !== 'unfinished' && (
        <p className="state lacking">
          <Icon name="warning" />
          {t.troubles[info.trouble]}
        </p>
      )}
      <Bonds info={info} />
      {info.progress < 1000 && (
        <Value name={info.improving ? t.building.improving : t.building.progress} value={info.progress} />
      )}
      {info.hp < 1000 && <Value name={t.building.condition} value={info.hp} />}
      {(info.progress < 1000 || info.builders.length > 0) && <Builders info={info} />}
      {info.kind === 'altar' && <DeedList />}
      {info.kind === 'hearth' && <BurnRoad />}
      {info.slots > 0 && (
        <>
          <div className="line">
            <span>{t.building.workers}</span>
            <Button
              icon="minus"
              className="small"
              tip={t.building.fewer}
              off={info.workers.length === 0}
              onClick={() => setWorkers(info.workers.length - 1)}
            />
            <strong>
              {info.workers.length}/{info.slots}
            </strong>
            <Button
              icon="plus"
              className="small"
              tip={t.building.more}
              off={info.workers.length >= info.slots}
              onClick={() => setWorkers(info.workers.length + 1)}
            />
          </div>
          {info.workers.length > 0 ? <People list={info.workers} /> : <p className="soft">{t.building.nobody}</p>}
        </>
      )}
      {info.sleepers.length > 0 && (
        <>
          <p>{t.building.sleepers}</p>
          <People list={info.sleepers} />
        </>
      )}
      {info.patients.length > 0 && (
        <>
          <p>{t.fever.patients}</p>
          <People list={info.patients} />
        </>
      )}
      {holds && (
        <p
          className="held-goods"
          role="img"
          aria-label={`${t.building.stored}: ${t.format.goods(info.stored, t.goods)}`}
        >
          {GOODS.map(
            (good, i) =>
              info.stored[i]! > 0 && (
                <span key={good}>
                  <Icon name={good} />
                  <b>{t.format.number(info.stored[i]!)}</b>
                </span>
              ),
          )}
        </p>
      )}
      {info.improvable && info.progress >= 1000 && <Improve info={info} />}
      {info.removable && (
        <div className="row end">
          <Button
            icon="move"
            hidden={sure}
            off={info.improving}
            tip={`${t.building.move}\n${info.improving ? t.building.moveLater : t.building.moveAbout}`}
            onClick={() => view.placing.set({ kind: info.kind, moving: info.id, col: info.col, level: info.level })}
          >
            {t.building.move}
          </Button>
          <Button
            icon={sure ? undefined : 'demolish'}
            className={sure ? 'danger' : ''}
            aria-label={sure ? `${t.building.sure} ${t.building.refund(refund)}` : undefined}
            tip={sure ? undefined : `${t.building.demolish}\n${t.building.refund(refund)}`}
            onBlur={() => setSure(false)}
            onPointerLeave={() => setSure(false)}
            onClick={() => (sure ? act({ do: 'demolish', building: info.id }) : setSure(true))}
          >
            {sure ? <Refund goods={info.refund} /> : t.building.demolish}
          </Button>
        </div>
      )}
    </>
  );
}

/** Whoever stands beside it and helps, or has help from it. */
function Bonds({ info: { bonds } }: { info: BuildingInfo }) {
  const { session } = useGame();
  return bonds.map(({ bond, with: id, works }) => {
    const other = session.building(id);
    return (
      other && (
        <p key={`${bond} ${id}`} className={works ? 'state' : 'state soft'}>
          <Icon name="health" />
          <span>{t.build.beside(bond, other)}</span>
        </p>
      )
    );
  });
}

/** What grows on the roof, who sees to it, and whether it may. Only in the Sporewood. */
function Roof({ building, cap }: { building: number; cap: CapInfo }) {
  const { act } = useGame();
  const { stage, grows, hand } = cap;
  const words = t.gauges.bloom.roof;
  const span = t.format.span;
  const state = {
    none: words.clean,
    sprout: words.sprout(span(cap.ripe_in)),
    ripe: words.ripe(span(cap.bursts_in)),
    red: words.red(span(cap.bursts_in)),
  }[stage];
  const blooms = cap.blooms.map(({ name }) => name);
  return (
    <>
      <p className={stage === 'red' && !hand ? 'state lacking' : 'state'}>
        <Icon name="fungal" />
        <span>
          {[state, hand && words.hand(hand.name), grows && words.grows, blooms.length > 0 && words.blooms(blooms)]
            .filter(Boolean)
            .join(' ')}
        </span>
      </p>
      {stage !== 'none' && !hand && (
        <Button
          className="rag main"
          tip={`${words.trim}\n${words.trimAbout(cap.food)}`}
          onClick={() => act({ do: 'trim', building })}
        >
          {words.trim}
        </Button>
      )}
      {grows !== null && (
        <Button
          className="rag"
          tip={grows ? `${words.clear}\n${words.clearAbout}` : `${words.grow}\n${words.growAbout}`}
          onClick={() => act({ do: 'let_grow', building, on: !grows })}
        >
          {grows ? words.clear : words.grow}
        </Button>
      )}
    </>
  );
}

/** The switch for the yellow rag, with its price. Only there while somebody is ill. */
function Rag({ building, rag }: { building: number; rag: RagInfo }) {
  const { act } = useGame();
  const { on, watcher, blocked } = rag;
  if (!on && blocked) return null;
  return (
    <>
      {on ? (
        <p className={watcher ? 'state' : 'state lacking'}>
          <Icon name="ill" />
          <span>{watcher ? t.fever.rag.watched(watcher.name) : t.fever.rag.unwatched}</span>
        </p>
      ) : (
        <p className="soft">{t.fever.rag.costs(rag)}</p>
      )}
      <Button
        className={on ? 'rag' : 'rag main'}
        tip={`${on ? t.fever.rag.take : t.fever.rag.hang}\n${on ? t.fever.rag.takeAbout : t.fever.rag.about}`}
        onClick={() => act({ do: 'isolate', building, on: !on })}
      >
        {on ? t.fever.rag.take : t.fever.rag.hang}
      </Button>
    </>
  );
}

/** The question before a building goes, with what comes back. In words it would be wider than the panel. */
function Refund({ goods }: { goods: BuildingInfo['refund'] }) {
  if (goods.every((amount) => amount === 0)) return <span>{t.building.sureOfNothing}</span>;
  return (
    <>
      <span>{t.building.sure}</span>
      {GOODS.map(
        (good, i) =>
          goods[i]! > 0 && (
            <Fragment key={good}>
              <b>{t.format.signed(goods[i]!)}</b>
              <Icon name={good} />
            </Fragment>
          ),
      )}
    </>
  );
}

/** Who builds here, and a way to get more of them. */
function Builders({ info }: { info: BuildingInfo }) {
  const { act } = useGame();
  return (
    <>
      <div className="line">
        <span>{info.progress < 1000 ? t.building.builders : t.building.menders}</span>
        {info.wants_hands && (
          <Button
            className="small"
            tip={`${t.building.sendHands}\n${t.building.sendHandsAbout}`}
            onClick={() => act({ do: 'send_hands', building: info.id })}
          >
            {t.building.sendHands}
          </Button>
        )}
      </div>
      {info.builders.length > 0 ? <People list={info.builders} /> : <p className="soft">{t.building.nobody}</p>}
    </>
  );
}

// -------------------------------------------------------------- person

function ResidentDetail({ info }: { info: ResidentInfo }) {
  const { session, view } = useGame();
  const entry = session.book().find((named) => named.id === info.id);
  const deeds = entry && t.people.deeds(entry.brought, entry.built);
  const place = (id: number | null, tip: string) => {
    const building = id === null ? null : session.building(id);
    return (
      building && (
        <Button tip={tip} onClick={() => view.selection.set({ type: 'building', id: building.id })}>
          {t.called(building)}
        </Button>
      )
    );
  };
  return (
    <>
      <Title picture={<Sprite spec={clothesOf(info)} tag="idle" round={900} />} name={info.name}>
        <span className="soft">{info.job ? t.jobs[info.job].task : t.noJob}</span>
      </Title>
      <p>{t.people.does(info.name, whatNow(info))}.</p>
      <p className="state">
        <Icon name={info.thought === 'none' || info.thought === 'happy' ? 'check' : 'warning'} />
        {t.thoughts[info.thought]}
      </p>
      {info.bloom && <InBloom bloom={info.bloom} />}
      {info.ill && <Fever ill={info.ill} />}
      <Value name={t.people.health} value={info.health} />
      <Value name={t.people.fed} value={info.fed} />
      <Value name={t.people.rest} value={info.rest} />
      <Value name={t.people.spirit} value={info.spirit} />
      {info.immune && <p className="soft">{t.fever.person.immune}</p>}
      {info.friend && (
        <p className="line">
          <span>{t.people.friend}</span>
          <People list={[info.friend]} />
        </p>
      )}
      {entry && (
        <p className="soft">
          {t.people.joined(entry.joined)}
          {deeds && `, ${deeds}`}.
        </p>
      )}
      <div className="row end wrap">
        {place(info.building, t.people.workplace)}
        {place(info.home, t.people.home)}
      </div>
    </>
  );
}

/** Where it comes from, who holds them, and when it is over. */
function InBloom({ bloom: { source, falls_in, held_by } }: { bloom: BloomInfo }) {
  const words = t.gauges.bloom.person;
  const lines = [
    words.from[source],
    held_by && words.held(held_by),
    falls_in === null ? words.about : words.falls(t.format.span(falls_in)),
  ];
  return (
    <p className="state" data-tip={`${words.name}\n${words.about}`}>
      <Icon name="bloom" />
      <span>
        <strong>{words.name}.</strong> {lines.filter(Boolean).join(' ')}
      </span>
    </p>
  );
}

/** How bad it is, from whom they have it, and how it goes on. */
function Fever({ ill }: { ill: IllInfo }) {
  const { person } = t.fever;
  return (
    <>
      <Value name={person.name} value={ill.severity} tone="poor" about={person.about} />
      <p>{[ill.from && person.from(ill.from), ...person.course(ill)].filter(Boolean).join(' ')}</p>
    </>
  );
}

/** What somebody is doing, where that is not at home on the back, and what they carry. */
function whatNow({ doing, place, carrying, ill }: ResidentInfo): string {
  const where = t.people.where[place];
  // On a rope one climbs, and gathering is only done on the ground.
  const what = where && doing === 'climb' ? null : ill && doing === 'down' ? t.fever.person.lies : t.doing[doing];
  const load = carrying && t.people.carrying(carrying[1], carrying[0]);
  return [what, doing === 'gather' ? null : where, load].filter(Boolean).join(', ');
}

// ---------------------------------------------------------------- site

/** Whether a mark would be refused at once. With the others it can be set, and a crew goes as soon as they are over. */
const FORBIDS: Record<Hindrance, boolean> = {
  no_lift: true,
  no_beds: true,
  feared: true,
  no_gatherers: false,
  no_hands: false,
  stores_full: false,
  plenty: false,
  danger: false,
  heat: false,
  deep: false,
  frost: false,
  too_fast: false,
  rag: false,
};

function SiteDetail({ info }: { info: SiteInfo }) {
  const { session, act } = useGame();
  const travellers = info.kind === 'travellers';
  const look = lookOf(info);
  const { lies, idle } = useHud(({ beast, people }) => ({ lies: beast.motion === 'exhausted', idle: people.idle }));
  const { text, tone, kept } = prospectOf(info, lies);
  const lift = session.catalog.buildings.find(({ kind }) => kind === 'lift')!;
  const mark = (on: boolean) => act({ do: 'mark_site', site: info.id, on });
  return (
    <>
      <Title
        picture={
          <span className={`token ${look} ${info.mirage ? 'mirage' : ''}`}>
            <SiteToken kind={info.kind} look={look} ill={info.ill} />
          </span>
        }
        name={t.siteName(info)}
      >
        <span className="soft">{info.good ? t.site.left(info.amount, info.max, info.good) : amountOf(info)}</span>
      </Title>
      {!travellers && (
        <Bar value={(info.amount * 1000) / Math.max(1, info.max)} label={t.siteName(info)} text={String(info.amount)} />
      )}
      <p className={tone === 'bad' ? 'state lacking' : 'state'}>
        <Icon name={tone === 'bad' ? 'warning' : tone === 'good' ? 'check' : 'length'} />
        <span>{text}</span>
      </p>
      {info.ill > 0 && look !== 'spent' && (
        <p className="state lacking">
          <Icon name="ill" />
          <span>{t.fever.camp}</span>
        </p>
      )}
      {info.mirage && (
        <p className="state">
          <Icon name="heat" />
          <span>{t.site.shimmers}</span>
        </p>
      )}
      {!!info.wakes && (
        <p className="state lacking">
          <Icon name="dry" />
          <span>{t.site.wakes(info.wakes)}</span>
        </p>
      )}
      {info.drifts && look !== 'spent' && <p className="soft">{t.gauges.draft.drifts.about}</p>}
      {info.spores > 0 && look !== 'spent' && (
        <p className="state lacking">
          <Icon name="bloom" />
          <span>{t.gauges.bloom.spores(t.format.percent(info.spores))}</span>
        </p>
      )}
      {kept && idle > 0 && <p className="soft">{t.site.moreHands(lift.slots)}</p>}
      {info.crew.length > 0 && <People list={info.crew} />}
      {look !== 'spent' && (
        <div className="row end">
          {info.marked ? (
            <Button icon="close" onClick={() => mark(false)}>
              {t.site.unmark}
            </Button>
          ) : (
            <Button
              icon="check"
              className="main"
              off={info.hindrance !== null && FORBIDS[info.hindrance]}
              tip={text}
              onClick={() => mark(true)}
            >
              {travellers ? t.site.invite : t.site.mark}
            </Button>
          )}
        </div>
      )}
    </>
  );
}

// --------------------------------------------------------------- beast

function BeastDetail() {
  const { session } = useGame();
  const { beast, load, temper, reasons } = useHud((hud) => ({
    beast: hud.beast,
    load: hud.load,
    temper: temperOf(hud),
    reasons: reasonsOf(hud.beast, hud.alerts, hud.sky.weather?.kind),
  }));
  return (
    <>
      <Title picture={<Icon name="mood" />} name={session.beastName}>
        <span className="soft">{temper.word}</span>
      </Title>
      {(['satiety', 'stamina', 'health', 'mood'] as const).map((value) => (
        <Value key={value} name={t.beast[value]} value={beast[value]} about={t.beast.about[value]} />
      ))}
      {beast.anger > 0 && <Value name={t.beast.anger} value={beast.anger} tone="poor" about={t.beast.about.anger} />}
      <p className="over">{t.beast.reasons}</p>
      <Reasons list={reasons} />
      <p className="over">
        {t.load.load}: {t.load.weight(load.weight, load.comfort)}
      </p>
      {load.tires >= NOTABLE_TOLL && <p className="soft">{t.load.tires(load.tires)}</p>}
      {load.weakness >= NOTABLE_WEAKNESS && (
        <p className="lacking">{t.load.weak(session.beastName, load.comfort, load.weakness)}</p>
      )}
      <Legacy />
    </>
  );
}

/** What earlier decisions have left us. */
function Legacy() {
  const { blades, forge, surgeon, truce, echo, foresight, calf } = useHud((hud) => hud.legacy);
  const list: [IconName, string][] = [];
  if (blades > 0) list.push(['blade', t.legacy.blades(blades)]);
  if (forge !== null) list.push(['fire', t.legacy.forge(forge)]);
  if (surgeon) list.push(['herbs', t.legacy.surgeon(surgeon.name)]);
  if (truce > 0) list.push(['reaver', t.legacy.truce(truce)]);
  if (echo) list.push(['horn', t.legacy.echo]);
  if (foresight) list.push(['fork', t.legacy.foresight]);
  if (calf !== null) list.push(['mood', t.legacy.calf(t.format.percent(calf))]);
  if (list.length === 0) return null;
  return (
    <>
      <p className="over">{t.legacy.title}</p>
      {list.map(([icon, text]) => (
        <p key={icon} className="state">
          <Icon name={icon} />
          {text}
        </p>
      ))}
    </>
  );
}

// ----------------------------------------------------------- overviews

/** How much is thrown overboard or held back with one click. */
const DISCARD_STEP = 10;
const RESERVE_STEP = 5;

function StoresDetail() {
  const { session, act } = useGame();
  const { amounts, trend, reserve, presses } = useHud((hud) => hud.stores);
  return (
    <>
      <Title picture={<Icon name="weight" />} name={t.stores.title} />
      {GOODS.map((good, i) => {
        const amount = amounts[i]!;
        const change = Math.round(trend[i]! / 10);
        const thrown = Math.min(DISCARD_STEP, amount);
        return (
          <div key={good} className="line stock">
            <Icon name={good} />
            <span>
              <span>
                <strong>{t.format.number(amount)}</strong> {t.goods[good]}
              </span>
              <span className="soft">
                {t.stores.weighs(Math.round((amount * session.catalog.goods_weight[i]! * presses) / 1000))}
                {change !== 0 && `, ${t.stores.perMinute(t.format.signed(change))}`}
              </span>
            </span>
            <Button
              icon="discard"
              className="small"
              off={amount === 0}
              tip={t.stores.discard(thrown, good)}
              onClick={() => act({ do: 'discard', good, amount: thrown })}
            />
          </div>
        );
      })}
      <div className="line" data-tip={t.stores.reserveAbout}>
        <span>{t.stores.reserve}</span>
        <Button
          icon="minus"
          className="small"
          off={reserve === 0}
          aria-label={`${t.stores.reserve} \u2212${RESERVE_STEP}`}
          onClick={() => act({ do: 'set_reserve', food: Math.max(0, reserve - RESERVE_STEP) })}
        />
        <strong>{t.format.number(reserve)}</strong>
        <Button
          icon="plus"
          className="small"
          aria-label={`${t.stores.reserve} +${RESERVE_STEP}`}
          onClick={() => act({ do: 'set_reserve', food: reserve + RESERVE_STEP })}
        />
      </div>
    </>
  );
}

/** Below this health somebody limps, in permille. */
const HURT = 600;

/** What is wrong with somebody, the worst first. */
function troubleOf({ health, fed, thought, ill }: ResidentInfo): { rank: number; icon: IconName; text: string } | null {
  if (ill) return { rank: 0, icon: 'ill', text: t.fever.person.ill(t.format.percent(ill.severity)) };
  if (health < HURT) return { rank: 0, icon: 'wounded', text: t.people.hurt(t.format.percent(health)) };
  if (fed === 0) return { rank: 1, icon: 'food', text: t.people.starving };
  return thought === 'hungry' ? { rank: 2, icon: 'food', text: t.people.hungry } : null;
}

/** Every kind of work the town has a place for. One click sends a free hand there, and another one takes it off again. */
function Posts() {
  const { session, act } = useGame();
  const { jobs, idle } = useHud((hud) => hud.people);
  /** One more, where a place is free, or one less, where somebody works. */
  const change = (job: Job, by: 1 | -1) => {
    const works = new Set(session.catalog.buildings.filter((spec) => spec.job === job).map((spec) => spec.kind));
    const fits = ({ workers, slots }: BuildingInfo) => (by > 0 ? workers.length < slots : workers.length > 0);
    const post = buildingIds(session)
      .map((id) => session.building(id))
      .find((info) => info && works.has(info.kind) && info.progress >= 1000 && fits(info));
    if (post) act({ do: 'set_workers', building: post.id, count: post.workers.length + by });
  };
  return (
    <ul className="jobs">
      {jobs
        .filter((job) => job.slots > 0)
        .map((posts) => ({ ...posts, not: whyNobodyGoes(posts, idle) }))
        .map(({ job, filled, slots, not }) => (
          <li key={job} className={filled === 0 ? 'lacking' : undefined}>
            <Icon name={job} />
            <span>
              {t.jobs[job].plural} {filled}/{slots}
              {filled === 0 && `: ${t.idlePosts[job]}`}
            </span>
            {filled > 0 && (
              <Button
                icon="minus"
                className="small"
                tip={`${t.people.recall}\n${t.people.recallAbout}`}
                onClick={() => change(job, -1)}
              />
            )}
            <Button
              icon="plus"
              className="small"
              off={not !== null}
              tip={`${t.people.send}\n${not ?? t.people.sendAbout}`}
              onClick={() => change(job, 1)}
            />
          </li>
        ))}
    </ul>
  );
}

function PeopleDetail() {
  const { session, view } = useGame();
  const { count, spirit } = useHud((hud) => hud.people);
  const unburied = useHud((hud) => hud.war.unburied);
  // Those in trouble first, everybody else in the steady order.
  const everyone = residentIds(session)
    .map((id) => session.resident(id))
    .filter((person) => person !== null)
    .map((person) => ({ person, trouble: troubleOf(person) }))
    .sort((a, b) => (a.trouble?.rank ?? 9) - (b.trouble?.rank ?? 9));
  const lost = session.book().filter((named) => named.fate !== null);
  return (
    <>
      <Title picture={<Icon name="people" />} name={t.people.count(count)} />
      <Value name={t.people.spirit} value={spirit} />
      <Posts />
      <ul className="everyone">
        {everyone.map(({ person, trouble }) => (
          <li key={person.id}>
            <button
              type="button"
              className="link"
              onClick={() => view.selection.set({ type: 'resident', id: person.id })}
            >
              <Icon name={trouble?.icon ?? person.job ?? 'idle'} />
              <strong>{person.name}</strong>
              {trouble && <span className="lacking">{trouble.text},</span>}
              <span>{whatNow({ ...person, carrying: null })}</span>
            </button>
          </li>
        ))}
      </ul>
      {lost.length > 0 && (
        <>
          <p className="over">
            {t.people.dead}
            {unburied > 0 && <span className="lacking">{`, ${t.people.waiting(unburied)}`}</span>}
          </p>
          <ul className="everyone gone">
            {lost.toReversed().map((named) => (
              <li key={named.id}>
                <span className="link">
                  <Icon name="grave" />
                  <strong>{t.book.name(named)}</strong> {t.book.fate(named, session.book())}
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
