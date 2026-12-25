import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ViewState } from '../../game/view-state';
import type { GameSession, Speed } from '../../sim/contract';
import { t } from '../../i18n';
import type { SaveError } from '../../save';
import { Game, type GameContext } from '../game';
import { useReadable, useSelect } from '../hooks';
import { Button } from '../parts/Button';
import { layout } from '../scale';
import { Alerts } from './Alerts';
import { Balance } from './Balance';
import { BeastCard } from './BeastCard';
import { Belt } from './Belt';
import { BigWords, useBigWords } from './BigWords';
import { Bristling } from './Bristling';
import { BuildBar } from './BuildBar';
import { DetailPanel, type Detail } from './details';
import { useCaution } from './caution';
import { Demand } from './Demand';
import { Encounter, EncounterEnding, useEncounter, useEnding } from './Encounter';
import { Fork } from './Fork';
import { Hints } from './Hints';
import { useKeys } from './keys';
import { MessageList } from './MessageList';
import { Messages } from './messages';
import { Pace } from './Pace';
import { PlacingCard } from './PlacingCard';
import { StoresCard } from './StoresCard';
import { Time } from './Time';
import { Blows, Threat } from './War';

interface PlayProps {
  session: GameSession;
  view: ViewState;
  /** A dialog lies above the game: no keys, no hints. */
  covered: boolean;
  /** The picture tells something on its own: the controls are out of sight. */
  away: boolean;
  saveError: SaveError | null;
  onMenu: () => void;
  onGuide: () => void;
  onOffer: () => void;
}

/** Everything around the beast while the journey goes on. */
export function Play({ session, view, covered, away, saveError, onMenu, onGuide, onOffer }: PlayProps) {
  const { compact } = useReadable(layout);
  const messages = useMemo(() => new Messages(session), [session]);
  useEffect(() => () => messages.destroy(), [messages]);

  const game = useMemo(
    (): GameContext => ({
      session,
      view,
      act(command) {
        const { ok, reject } = session.send(command);
        // Pressing a key twice is no mistake worth a message.
        if (reject && reject.why !== 'no_effect') messages.refuse(reject);
        return ok;
      },
      askForLife: onOffer,
    }),
    [session, view, messages, onOffer],
  );

  const [building, setBuilding] = useState(false);
  const [detail, setDetail] = useState<Detail | null>(null);
  const placing = useReadable(view.placing) !== null;
  const selected = useReadable(view.selection) !== null;
  const bristling = useSelect(session.hud, (hud) => hud.beast.motion === 'bristling');
  const demanding = useSelect(session.hud, (hud) => hud.beast.demand !== null);
  const stage = useSelect(session.hud, (hud) => hud.beast.stage);
  const fighting = useSelect(
    session.hud,
    ({ war }) => war.coming !== null || war.here.length > 0 || war.wyrm !== null || war.arms,
  );
  const forkAhead = useSelect(session.hud, (hud) => hud.route.fork !== null);
  // Folded in a loaded journey whose way is already chosen.
  const [forkOpen, setForkOpen] = useState(() => (session.hud.get().route.fork?.choice ?? null) === null);
  // Every new fork shows itself, even if the last one was folded up.
  useEffect(() => {
    if (!forkAhead) setForkOpen(true);
  }, [forkAhead]);
  const forkShown = forkOpen && !placing;
  /** Something that cannot wait has the place below the belt for itself. */
  const urgent = bristling || demanding || fighting;
  const words = useBigWords(session, away);

  const goOn = useCaution(session);
  const encounter = useEncounter(session);
  const [ending, forgetEnding] = useEnding(session, goOn);
  const telling = encounter !== null || ending !== null;

  const resumeAt = useRef<Speed>(1);
  const togglePause = useCallback(() => {
    const speed = session.speed.get();
    if (speed !== 0) resumeAt.current = speed;
    session.setSpeed(speed === 0 ? resumeAt.current : 0);
  }, [session]);

  const openDetail = useCallback(
    (next: Detail | null) => {
      view.selection.set(null);
      setDetail(next);
    },
    [view],
  );
  const closeDetail = useCallback(() => openDetail(null), [openDetail]);

  useKeys(game, covered || away, {
    pause: togglePause,
    build: () => setBuilding((open) => !open),
    stores: () => openDetail(detail === 'stores' ? null : 'stores'),
    people: () => openDetail(detail === 'people' ? null : 'people'),
    guide: onGuide,
    back: () => {
      if (building) setBuilding(false);
      else if (selected || detail) closeDetail();
      else onMenu();
    },
  });

  return (
    <Game value={game}>
      <div
        className={`play red-${stage} ${building && !placing ? 'building-open' : ''} ${away ? 'away' : ''}`}
        inert={away}
      >
        <div className="top-left">
          <BeastCard />
          <Alerts most={compact ? 2 : 3} saveError={saveError} />
        </div>
        <div className="top-middle">
          <Belt onFork={() => setForkOpen(true)} />
          {bristling ? <Bristling /> : demanding && <Demand />}
          {fighting && <Threat />}
          {!telling && !words?.dark && <Fork open={forkShown && !urgent} onOpen={setForkOpen} />}
          {!covered && !away && !words && !placing && !urgent && !telling && !(forkAhead && forkShown) && <Hints />}
        </div>
        <div className="top-right">
          <StoresCard onOpen={openDetail} />
          {!placing && <DetailPanel detail={detail} onClose={closeDetail} />}
        </div>
        {words && !urgent && !telling && (words.dark || !forkAhead) && (
          <BigWords key={words.key} title={words.title} line={words.line} dark={words.dark} />
        )}
        {encounter ? (
          <Encounter key={encounter.kind} encounter={encounter} />
        ) : (
          ending && <EncounterEnding ended={ending} brief={fighting} onClose={forgetEnding} />
        )}
        <div className="bottom">
          {placing ? <PlacingCard /> : building && <BuildBar onClose={() => setBuilding(false)} />}
          <div className="bottom-row">
            <div className="bottom-left">
              <MessageList messages={messages} />
              <Button
                icon="build"
                className="build-button"
                aria-pressed={building}
                tip={`${t.build.open} (B)`}
                onClick={() => setBuilding(!building)}
              >
                {t.build.open}
              </Button>
            </div>
            <section className="panel controls">
              {fighting && !placing ? <Blows /> : <Balance />}
              <Pace />
            </section>
            <Time onPause={togglePause} onMenu={onMenu} />
          </div>
        </div>
      </div>
    </Game>
  );
}
