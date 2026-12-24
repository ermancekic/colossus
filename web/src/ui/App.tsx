import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { createSession } from '../game/session';
import type { ViewState } from '../game/view-state';
import type { NewGame } from '../generated/types';
import { keepSaved, saves, type SaveError } from '../save';
import type { GameSession, Speed } from '../sim/contract';
import type { World } from '../world';
import { useSelect, useWindowEvent } from './hooks';
import { Tips } from './parts/Tips';
import { Play } from './play/Play';
import { End } from './screens/End';
import { Guide } from './screens/Guide';
import { Menu } from './screens/Menu';
import { NewJourney } from './screens/NewJourney';
import { SavesDialog } from './screens/SavesDialog';
import { SettingsDialog } from './screens/SettingsDialog';
import { Title } from './screens/Title';
import { Surface } from './Surface';

export type Dialog = 'new' | 'menu' | 'saves' | 'settings' | 'guide';

interface Journey {
  id: string;
  session: GameSession;
  /** False for the walk behind the title screen. */
  played: boolean;
}

const journeyOf = (session: GameSession, played: boolean): Journey => ({ id: crypto.randomUUID(), session, played });

const wander = () => journeyOf(createSession({ seed: crypto.randomUUID(), beast_name: '' }), false);

/** Which journey is shown, and which dialogs lie above it. */
export function App({ world, view }: { world: World; view: ViewState }) {
  const [journey, setJourney] = useState(wander);
  const { session, played } = journey;
  /** Why the last automatic save failed. */
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [dialogs, setDialogs] = useState<readonly Dialog[]>([]);
  const open = useCallback((dialog: Dialog) => setDialogs((list) => [...list, dialog]), []);
  const back = useCallback(() => setDialogs((list) => list.slice(0, -1)), []);

  useEffect(() => {
    world.show(session);
    view.selection.set(null);
    view.placing.set(null);
    view.hint.set(null);
    const stopSaving = played
      ? keepSaved(saves, session, (result) => setSaveError(result.ok ? null : result.error))
      : null;
    return () => {
      void stopSaving?.();
      world.show(null);
      session.dispose();
    };
  }, [world, view, session, played]);

  const begin = (next: Journey) => {
    setDialogs([]);
    setJourney(next);
  };
  const play = (next: GameSession) => begin(journeyOf(next, true));
  const start = (options: NewGame) => play(createSession(options));
  const toTitle = () => begin(wander());

  const over = useSelect(session.hud, (hud) => hud.outcome !== null);
  const [travelsOn, setTravelsOn] = useState(false);
  useEffect(() => {
    if (!over) setTravelsOn(false);
    // Nobody watches the title for a whole journey, but somebody might leave it open.
    else if (!played) setJourney(wander());
  }, [over, played]);

  const ended = played && over && !travelsOn;
  const covered = dialogs.length > 0 || ended;
  usePauseWhile(played && covered, session);

  useWindowEvent('keydown', (event) => {
    if (played || covered || event.key !== 'F1') return;
    event.preventDefault();
    open('guide');
  });

  const shown = (dialog: Dialog) => {
    switch (dialog) {
      case 'new':
        return <NewJourney catalog={session.catalog} onStart={start} onClose={back} />;
      case 'menu':
        return <Menu onOpen={open} onHome={toTitle} onClose={back} />;
      case 'saves':
        return <SavesDialog session={played ? session : null} onLoad={play} onClose={back} />;
      case 'settings':
        return <SettingsDialog view={view} onClose={back} />;
      case 'guide':
        return <Guide onClose={back} />;
    }
  };
  return (
    <Surface>
      {played ? (
        <Play
          key={journey.id}
          session={session}
          view={view}
          covered={covered}
          saveError={saveError}
          onMenu={() => open('menu')}
          onGuide={() => open('guide')}
        />
      ) : (
        <Title onOpen={open} onContinue={play} listVersion={dialogs.length} />
      )}
      {ended && (
        <End
          session={session}
          onTravelOn={() => {
            if (session.send({ do: 'travel_on' }).ok) setTravelsOn(true);
          }}
          onNew={() => open('new')}
          onHome={toTitle}
        />
      )}
      {/* All of them, so that closing one gives the focus back to the one below. */}
      {dialogs.map((dialog) => (
        <Fragment key={dialog}>{shown(dialog)}</Fragment>
      ))}
      <Tips />
    </Surface>
  );
}

function usePauseWhile(covered: boolean, session: GameSession): void {
  const before = useRef<Speed>(1);
  useEffect(() => {
    if (!covered) return;
    before.current = session.speed.get();
    session.setSpeed(0);
    return () => session.setSpeed(before.current);
  }, [covered, session]);
}
