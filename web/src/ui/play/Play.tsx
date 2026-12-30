import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { afterRunning } from '../../game/countdown';
import { Observable } from '../../game/observable';
import type { ViewState } from '../../game/view-state';
import { Head } from '../../generated/layout';
import type { Aftermath, Command, Hud } from '../../generated/types';
import type { GameSession } from '../../sim/contract';
import { t } from '../../i18n';
import type { SaveError } from '../../save';
import { sounds } from '../../sound';
import { Game, useGame, type GameContext } from '../game';
import { pageAbout } from '../guide/about';
import type { EntryId } from '../guide/entries';
import { useHeight, useReadable, useSame, useSelect } from '../hooks';
import { Button } from '../parts/Button';
import { layout } from '../scale';
import { caution } from '../settings';
import { Balance } from './Balance';
import { BeastCard } from './BeastCard';
import { Belt } from './Belt';
import { BigWords } from './BigWords';
import { Bristling } from './Bristling';
import { BuildBar } from './BuildBar';
import { burnWith, fuelOf } from './BurnRoad';
import { Tempo } from './caution';
import { Chips } from './Chips';
import { inDanger } from './danger';
import { DetailPanel, type Detail } from './details';
import { areUp } from './dunes';
import { Demand } from './Demand';
import { Busy, EncounterEnding, Question, type Ended } from './Encounter';
import { Fork } from './Fork';
import { Hint, isLesson, useHint } from './Hints';
import { deafTo } from './Hush';
import { useKeys, type Asked } from './keys';
import { Messages } from './messages';
import { News } from './News';
import { Pace } from './Pace';
import { PlacingCard } from './PlacingCard';
import { awaits, isBeyondUs } from './prospect';
import { ROOM, Sky } from './sky';
import {
  foldedOf,
  forkWaits,
  givesWay,
  isStory,
  isUrgent,
  share,
  tokenIsEnough,
  type Claim,
  type Claims,
} from './slot';
import { Pointer, Step } from './Step';
import { buildsAny, useStep } from './steps';
import { StoresCard } from './StoresCard';
import { isWading } from './tide';
import { Time } from './Time';
import { isPressing } from './told';
import { Voice } from './Voice';
import { Blows, comingOf, Coming, Fight, fireAt, isFight, isUnfought, roomForFight } from './War';
import { isCalled } from './wood';
import { isStormy } from './worries';

interface PlayProps {
  session: GameSession;
  view: ViewState;
  /** A dialog lies above the game: no keys, no hints. */
  covered: boolean;
  /** The picture tells something on its own: the controls are out of sight. */
  away: boolean;
  saveError: SaveError | null;
  onMenu: () => void;
  /** At the page about what is chosen, or wherever it was closed. */
  onGuide: (at: EntryId | null) => void;
  onOffer: () => void;
}

/** So many letters fit into the line about those whom nobody should fight, between the cards of a small screen. */
const FITS_THERE = 36;

/** So long after the building is done Esc still means that, and not the menu. */
const HABIT_MS = 500;

/** Units the picture lies lower at sea while a card stands beside the town. */
const SINKS = 34;
/** So long an encounter has to be open before somebody reads it. */
const BEGINS_TO_READ_MS = 1_200;

/** Everything around the beast while the journey goes on. */
export function Play({ session, view, covered, away, saveError, onMenu, onGuide, onOffer }: PlayProps) {
  const { compact, low, scale } = useReadable(layout);
  const { messages, sky, tempo, named } = useMemo(
    () => ({
      named: new Observable(''),
      messages: new Messages(session),
      sky: new Sky(session, view.hushed),
      tempo: new Tempo(session, caution.get),
    }),
    [session, view],
  );
  useEffect(
    () => () => {
      messages.destroy();
      sky.destroy();
      tempo.destroy();
    },
    [messages, sky, tempo],
  );

  const game = useMemo(
    (): GameContext => ({
      session,
      view,
      named,
      act(command) {
        const fatal = isFatal(command, session.hud.get());
        if (fatal && !messages.means(JSON.stringify(command), t.deeds.killsAsk(session.beastName))) return false;
        const { ok, reject } = session.send(command);
        if (fatal && ok) messages.forgetAnswer();
        // Pressing a key twice is no mistake worth a message.
        if (reject && reject.why !== 'no_effect') {
          messages.refuse(reject);
          sounds.play('ui/refuse');
        }
        return ok;
      },
      askForLife: onOffer,
    }),
    [session, view, named, messages, onOffer],
  );

  const [building, setBuilding] = useState(false);
  useEffect(() => {
    view.building.set(building);
    return () => view.building.set(false);
  }, [view, building]);
  const [detail, setDetail] = useState<Detail | null>(null);
  const openDetail = useCallback(
    (next: Detail | null) => {
      view.selection.set(null);
      setDetail(next);
    },
    [view],
  );
  const closeDetail = useCallback(() => openDetail(null), [openDetail]);
  const placing = useReadable(view.placing) !== null;
  const selected = useReadable(view.selection) !== null;
  const stage = useSelect(session.hud, (hud) => hud.beast.stage);
  const encounter = useSelect(session.hud, (hud) => (hud.encounter?.state === 'open' ? hud.encounter : null));
  const danger = useSelect(session.hud, inDanger);
  const fighting = useSelect(session.hud, isFight);
  const working = useSelect(session.hud, ({ encounter: tale }) => tale?.state === 'busy');
  const unfought = useSelect(session.hud, isUnfought);
  const parade = useReadable(view.parade);
  const [ended, setEnded] = useEnded(session);
  const hint = useHint(session, view);
  const busy = useSame({ building, placing });
  const step = useStep(session, busy);
  /** The last hint that has been there for long enough to be read. */
  const [readHint, setReadHint] = useState<typeof hint>(null);

  // Every new fork shows itself, even if the last one was folded up. One whose way is chosen waits folded.
  const fork = useSelect(session.hud, ({ route }) => (route.fork ? route.leg : null));
  const [forkFolded, foldFork] = useState(() => isChosen(session));
  const forkBefore = useRef(fork);
  useEffect(() => {
    if (forkBefore.current !== fork) foldFork(isChosen(session));
    forkBefore.current = fork;
  }, [session, fork]);

  // ------------------------------------------- the place below the belt

  const urgent = useSelect(session.hud, (hud) => ({
    demand: hud.beast.demand !== null,
    shaking: hud.beast.motion === 'bristling',
    raid: comingOf(hud) !== null,
  }));
  /** Nobody has announced them: they are up. */
  const awake = useSelect(session.hud, (hud) => (hud.land?.awake ?? false) || areUp(hud));
  const there: Claims = useSame({
    ...urgent,
    tale: encounter !== null,
    fork: fork !== null,
    ending: ended !== null,
    // Behind the opening nobody could read it.
    hint: (hint !== null || step !== null) && !away,
  });
  const [asked, setAsked] = useState<Claim | null>(null);
  const words = useReadable(sky.words);
  const speaking = words?.title !== undefined;
  const silence = useReadable(sky.silence);
  /** Whoever is reading an encounter while the big words come goes on reading. */
  const [reading, setReading] = useState(false);
  const lesson = hint !== null && isLesson(hint) && readHint !== hint;
  // Below the town the fork would take the picture of a storm as well.
  // Nor does anybody compare two roads while there is fighting.
  const waits = useSelect(session.hud, (hud) => forkWaits(hud, parade || lesson || danger || (low && isStormy(hud))));
  const pressing = useSelect(session.hud, isPressing);
  const moment = useSelect(session.hud, (hud) => isWading(hud) || isCalled(hud)) || (hint === null && pressing);
  const folded = foldedOf({
    low,
    placing,
    building,
    danger,
    forkFolded,
    forkWaits: waits,
    speaking,
    reading,
    working,
    parade,
    lesson,
    moment,
    teaching: hint === null && step !== null && !compact,
  });
  /** An encounter and what the player looks at share the right edge. Whatever was opened last has it. */
  const looking = !low && (selected || detail !== null);
  const { card, chips } = share(there, folded, placing ? null : asked, looking);
  /** Where there is room it stands beside the town, in the open sky. */
  const beside = !low && isStory(card);
  useEffect(() => {
    if (speaking) return;
    if (card !== 'tale') return setReading(false);
    // Whoever has only just seen it open has not begun to read.
    const timer = setTimeout(() => setReading(true), BEGINS_TO_READ_MS);
    return () => clearTimeout(timer);
  }, [speaking, card]);
  const thereBefore = useRef(there);
  useEffect(() => {
    const before = thereBefore.current;
    thereBefore.current = there;
    setAsked((claim) => (claim && givesWay(claim, before, there) ? null : claim));
    // Whoever has to decide or to fight wants to see the beast, not the building cards.
    const comes = (claim: Claim) => there[claim] && !before[claim];
    if (comes('tale') || comes('raid') || comes('demand')) setBuilding(false);
    if (!low && (comes('tale') || comes('ending'))) closeDetail();
  }, [there, low, closeDetail]);
  useEffect(() => {
    if (awake) setBuilding(false);
  }, [awake]);
  // Whoever takes the first steps wants to see them at it, and where nothing more can be put up the cards are only in the way.
  const learning = step !== null;
  useEffect(
    () =>
      session.onEvents((events) => {
        if (events.some(({ ev }) => ev === 'building_placed') && (learning || !buildsAny(session))) setBuilding(false);
      }),
    [session, learning],
  );
  const bring = (claim: Claim) => {
    if (!there[claim]) return;
    setBuilding(false);
    view.placing.set(null);
    if (claim === 'fork') foldFork(false);
    if (!low && isStory(claim)) closeDetail();
    setAsked(claim);
  };
  const foldTheFork = () => {
    foldFork(true);
    setAsked(null);
  };
  const closeEnding = useCallback(() => setEnded(null), [setEnded]);

  /**
   * On small screens the wide cards would lie on the town, so they lie on the
   * road. So do a demand and a shaking once there are foes among the houses, or
   * the two rows about whom nobody should fight have the room below the belt.
   * There they stay, however quickly the foes come and go.
   */
  const invaded = useSelect(session.hud, (hud) => hud.war.aboard > 0);
  const lowered = useRef<Claim | null>(null);
  if ((invaded || unfought) && (card === 'demand' || card === 'shaking')) lowered.current = card;
  else if (lowered.current !== card) lowered.current = null;
  const atTheRoad = low && (card === 'fork' || isStory(card) || (card !== null && lowered.current === card));
  const urgentCard = card !== null && isUrgent(card);
  useEffect(() => {
    // An encounter leaves no sky, and nobody is torn from what came of it for a landscape.
    // The fork of a new stretch can wait until the land has said its name.
    if (away || covered || urgentCard || (card === 'tale' && !low)) sky.room = ROOM.none;
    else if (danger) sky.room = ROOM.fight;
    else sky.room = card === 'ending' && !atTheRoad ? ROOM.peace : ROOM.free;
  }, [sky, away, covered, urgentCard, low, card, atTheRoad, danger]);
  /** Out there the beast stands higher, and a card beside the town would lie on its head. */
  const wading = useSelect(session.hud, (hud) => hud.land?.gauge === 'draft') && beside;
  const [ground, floor] = useHeight();
  /** Nor do the buildings to choose from lie on the town they are for. */
  const covers = atTheRoad || (low && building && !placing);
  useEffect(() => {
    view.road.set(covers ? floor * scale : 0);
    view.sunk.set(wading ? SINKS : 0);
    return () => {
      view.road.set(0);
      view.sunk.set(0);
    };
  }, [view, covers, floor, scale, wading]);
  useStretchTitle(session, sky, away);
  useEffect(() => {
    // Triumph and death are not to be rushed either.
    tempo.reading = card === 'ending' || speaking;
  }, [tempo, card, speaking]);

  // --------------------------------------------------------------- keys

  const togglePause = useCallback(() => {
    sounds.play(session.speed.get() === 0 ? 'ui/on' : 'ui/halt');
    tempo.togglePause();
  }, [session, tempo]);
  const question = useRef<Asked | null>(null);
  const built = useRef(-Infinity);
  useEffect(() => {
    if (placing || building) return () => void (built.current = performance.now());
  }, [placing, building]);
  const burn = () => {
    const { burn } = session.hud.get().deeds;
    const fuel = burn.wait === 0 ? fuelOf(burn) : null;
    if (fuel && !messages.means(`burn ${fuel === 'chair' ? fuel : fuel.id}`, t.burn.again(fuel))) return;
    if (game.act(burnWith(fuel))) messages.forgetAnswer();
  };
  /** The sign on the belt brings the card, or says why there is none. */
  const askTale = () => {
    const { encounter: tale } = session.hud.get();
    if (there.tale) bring('tale');
    else if (tale) messages.answer(awaits(tale, danger), 'plain');
  };
  // Whoever lacks what they ask for hears it while there is still time to get it.
  const beyondUs = useSelect(session.hud, (hud) =>
    hud.encounter && !inDanger(hud) && isBeyondUs(hud.encounter) ? hud.encounter.kind : null,
  );
  useEffect(() => {
    const { encounter: tale } = session.hud.get();
    if (!beyondUs || !tale) return;
    messages.answer(awaits(tale, false));
    // Something has been brought home meanwhile, and there is a choice after all.
    return () => messages.forgetAnswer();
  }, [beyondUs, session, messages]);
  const lookUp = () => onGuide(pageAbout(session, view));
  useKeys(
    game,
    covered || away,
    {
      pause: togglePause,
      speed: (speed) => tempo.choose(speed),
      build: () => setBuilding((open) => !open),
      stores: () => openDetail(detail === 'stores' ? null : 'stores'),
      people: () => openDetail(detail === 'people' ? null : 'people'),
      log: () => openDetail(detail === 'log' ? null : 'log'),
      guide: lookUp,
      burn,
      horn: () => {
        const deaf = deafTo(session.hud.get());
        if (deaf) messages.answer(deaf);
        else game.act({ do: 'recall' });
      },
      goOn: () => card === 'ending' && closeEnding(),
      back: () => {
        if (building) setBuilding(false);
        else if (selected || detail) closeDetail();
        else if (card === 'ending') closeEnding();
        else if (performance.now() - built.current > HABIT_MS) onMenu();
      },
    },
    question,
  );

  const fire = useSelect(session.hud, (hud) => fireAt(hud, card === 'raid'));
  const cards: Record<Claim, () => React.ReactNode> = {
    demand: () => <Demand />,
    shaking: () => <Bristling />,
    raid: () => <Coming fire={fire === 'card'} />,
    tale: () => encounter && <Question key={encounter.kind} encounter={encounter} asked={question} />,
    fork: () => <Fork onFold={foldTheFork} />,
    ending: () => ended && <EncounterEnding ended={ended} onClose={closeEnding} />,
    hint: () =>
      hint ? <Hint key={hint} id={hint} onRead={setReadHint} /> : step && <Step key={step.id} {...step} busy={busy} />,
  };
  const shown = card && !silence && cards[card]();
  /** The arrow goes with the words, and stays where these had to make room for what is being done. */
  const pointing = !hint && !silence && !covered && (card === 'hint' || (card === null && (building || placing)));
  const kept = useSelect(session.hud, roomForFight);
  /** On a small screen the roofs begin right below. Then the line about those whom nobody should fight says it. */
  const told = compact && unfought && words && !words.title && words.line!.length <= FITS_THERE ? words : null;
  const token = useSelect(session.hud, (hud) => tokenIsEnough(hud, low, isFirstLight(session)));
  const spoken = words && !told && <BigWords key={words.key} words={words} thin={compact} />;
  /** The words have the only line of sky for as long as they are there. Nothing is pushed around for that. */
  const hidden = compact && !!spoken && !atTheRoad;
  const planks = chips.filter((claim) => (claim !== 'fork' || !token) && (!hidden || isUrgent(claim)));
  const waiting = !silence && (
    <div className="chips">
      <Chips claims={planks} ended={ended} onBring={bring} />
    </div>
  );
  return (
    <Game value={game}>
      <div
        className={`play red-${stage} ${fighting ? 'fighting' : ''} ${beside ? 'telling' : ''} ${away ? 'away' : ''}`}
        style={{ '--floor': `${floor}px` } as React.CSSProperties}
        inert={away}
      >
        <div className="top-left">
          <BeastCard onLog={() => openDetail(detail === 'log' ? null : 'log')} />
          <News messages={messages} saveError={saveError} onOpen={openDetail} />
        </div>
        <div className="top-middle">
          <Belt onFork={() => bring('fork')} onTale={askTale} />
          {!silence && (
            <div
              className={kept > 0 && !low ? 'strips kept' : 'strips'}
              style={{ '--kept': `${kept}px` } as React.CSSProperties}
            >
              <Fight fire={fire === 'line'} told={told} />
              <Busy />
              <Voice
                quiet={!!shown || speaking || danger}
                brief={danger}
                narrow={compact}
                burning={fire !== null}
                saveError={saveError}
                onOpen={openDetail}
              />
            </div>
          )}
          {/* Where the roofs begin right below the belt, one line of sky is left. */}
          {compact && spoken}
          {!atTheRoad && !beside && shown}
          {!atTheRoad && waiting}
          {!compact && spoken}
        </div>
        <div className="top-right">
          <StoresCard onOpen={openDetail} />
          {beside
            ? shown
            : !placing && <DetailPanel detail={detail} log={messages.log} onLookUp={lookUp} onClose={closeDetail} />}
        </div>
        <div className="bottom">
          {atTheRoad && waiting}
          <div className="ground" ref={ground}>
            {atTheRoad && shown}
            {placing ? <PlacingCard /> : building && <BuildBar onClose={() => setBuilding(false)} />}
            {!(compact && building && !placing) && (
              <div className="bottom-row">
                <BuildButton open={building} onClick={() => setBuilding(!building)} />
                <section className="panel controls">
                  {fighting && !placing ? (
                    <>
                      <Blows />
                      <Balance small />
                    </>
                  ) : (
                    <Balance />
                  )}
                  <Pace />
                </section>
                <Time onPause={togglePause} onSpeed={(speed) => tempo.choose(speed)} onMenu={onMenu} />
              </div>
            )}
          </div>
        </div>
        {step && !step.done && pointing && <Pointer {...step} busy={busy} />}
      </div>
    </Game>
  );
}

/** The only wooden button with a word on it: with this everything begins. */
function BuildButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const { named } = useGame();
  const advised = useReadable(named).includes('B');
  return (
    <Button
      icon="build"
      className="build-button"
      data-teach="build"
      aria-pressed={open}
      calls={advised && !open && 'B'}
      tip={`${t.build.open} (B)`}
      onClick={onClick}
    >
      {t.build.open}
    </Button>
  );
}

/** The beast would not outlive what is ordered. */
function isFatal(command: Command, { deeds, encounter }: Hud): boolean {
  if (command.do === 'goad') return deeds.goad_kills && deeds.goad_wait === 0;
  if (command.do === 'bleed') return deeds.bleed_kills && deeds.bleed_wait === 0;
  return command.do === 'decide' && encounter?.choices[command.choice]?.peril === 'death';
}

/** It runs across the dunes, and over the town. */
const isFirstLight = ({ frame }: GameSession) => frame.current[Head.Dawn] !== 0;

const isChosen = (session: GameSession) => (session.hud.get().route.fork?.choice ?? null) !== null;

const CALF_ENDS: ReadonlySet<Aftermath> = new Set(['calf_dies', 'calf_lost', 'calf_parts']);

/** What came of the last decision, until it has been read, or until it is not true any more. */
function useEnded(session: GameSession): [Ended | null, (ended: Ended | null) => void] {
  const [ended, setEnded] = useState<Ended | null>(null);
  useEffect(
    () =>
      session.onEvents((events) => {
        const end = events.findLast((event) => event.ev === 'encounter_ends');
        // What we merely walked past is only worth a line among the messages.
        if (end && !end.by_itself) setEnded(end);
        // The calf that trots along on the picture is not there any more.
        if (events.some((event) => event.ev === 'aftermath' && CALF_ENDS.has(event.what)))
          setEnded((open) => (open?.kind === 'calf' ? null : open));
      }),
    [session],
  );
  useEffect(() => (ended ? afterRunning(session, OLD_NEWS_MS, () => setEnded(null)) : undefined), [session, ended]);
  return [ended, setEnded];
}

/** Whoever has not looked at it by then has other worries, and does not want to be torn from them. The book knows it. */
const OLD_NEWS_MS = 90_000;

/** So long it takes until belt and cards are back after an arrival. */
const RETURNS_MS = 2_000;
/** Units from its beginning after which nobody has only just come into a stretch. */
const ENTERED = 150;

/**
 * Every new landscape is worth a few big words. So is the moment in which the warm valley is left again.
 * Whoever takes up a journey in the middle of a stretch knows where that was.
 */
function useStretchTitle(session: GameSession, sky: Sky, away: boolean): void {
  const { leg, biome, over } = useSelect(session.hud, ({ route, outcome }) => ({
    leg: route.leg,
    biome: route.biome,
    over: outcome !== null,
  }));
  const arrived = useRef(false);
  /** The flight down from the clouds takes as long as it takes, and the beast walks on meanwhile. */
  const landing = useRef(away);
  useEffect(() => {
    const { leg_length, leg_left } = session.hud.get().route;
    if (over) arrived.current = true;
    else if (arrived.current) {
      arrived.current = false;
      // Not before everything around the picture is back.
      afterRunning(session, RETURNS_MS, () => sky.say(t.sky.onAgain, ROOM.peace));
    } else if (!away && (landing.current || leg_length - leg_left < ENTERED)) {
      landing.current = false;
      sky.say({ title: t.legTitle(biome), line: t.lands[biome].lesson, heavy: true }, ROOM.free, false);
    }
  }, [session, sky, leg, biome, away, over]);
}
