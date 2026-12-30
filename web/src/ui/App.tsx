import { Fragment, useCallback, useEffect, useRef, useState } from 'react';
import { isFrozen, toldIn } from '../game/ending';
import { createSession } from '../game/session';
import type { ViewState } from '../game/view-state';
import type { NewGame } from '../generated/types';
import { keepSaved, saves, type SaveError } from '../save';
import type { GameSession, Speed } from '../sim/contract';
import { accompany } from '../sound/accompany';
import type { World } from '../world';
import { t } from '../i18n';
import type { EntryId } from './guide/entries';
import { useReadable, useSelect, useSkip, useWindowEvent } from './hooks';
import { Dialog } from './parts/Dialog';
import { Tips } from './parts/Tips';
import { Play } from './play/Play';
import { layout } from './scale';
import { knownTales, toggleSound } from './settings';
import { Broken } from './screens/Broken';
import { End } from './screens/End';
import { Finale } from './screens/Finale';
import { Guide } from './screens/Guide';
import { Menu } from './screens/Menu';
import { NewJourney } from './screens/NewJourney';
import { Offering } from './screens/Offering';
import { Opening } from './screens/Opening';
import { SavesDialog } from './screens/SavesDialog';
import { SettingsDialog } from './screens/SettingsDialog';
import { Title } from './screens/Title';
import { Surface } from './Surface';

export type DialogName = 'new' | 'menu' | 'saves' | 'settings' | 'guide' | 'offer';

interface Journey {
  id: string;
  session: GameSession;
  /** The walk behind the title screen, a journey that sets out, or one that goes on. */
  kind: 'title' | 'new' | 'loaded';
}

const journeyOf = (session: GameSession, kind: Journey['kind']): Journey => ({
  id: crypto.randomUUID(),
  session,
  kind,
});

const wander = () => journeyOf(createSession({ seed: crypto.randomUUID(), beast_name: '', known: [] }), 'title');

/** So long nothing ends it: whoever was just trying to save the beast is still hammering on the keys. */
const HELD_MS = 2_500;

/** Which journey is shown, and which dialogs lie above it. */
export function App({ world, view }: { world: World; view: ViewState }) {
  const [journey, setJourney] = useState(wander);
  const { session, kind } = journey;
  const played = kind !== 'title';
  /** Why the last automatic save failed. */
  const [saveError, setSaveError] = useState<SaveError | null>(null);
  const [dialogs, setDialogs] = useState<readonly DialogName[]>([]);
  const open = useCallback((dialog: DialogName) => setDialogs((list) => [...list, dialog]), []);
  const back = useCallback(() => setDialogs((list) => list.slice(0, -1)), []);
  /** The page at which the guide opens this time. Without one it is where it was closed. */
  const [page, setPage] = useState<EntryId | null>(null);

  useEffect(() => {
    view.shot.set(kind === 'title' ? 'title' : kind === 'new' ? 'opening' : 'play');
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
  }, [world, view, session, kind, played]);

  useEffect(() => accompany(session, view), [session, view]);

  useEffect(() => {
    if (!played) return;
    return session.onEvents((events) => {
      for (const event of events) {
        if (event.ev !== 'encounter_opens') continue;
        knownTales.update((known) => (known.includes(event.kind) ? known : [...known, event.kind]));
      }
    });
  }, [session, played]);

  const askForLife = useCallback(() => open('offer'), [open]);

  const begin = (next: Journey) => {
    setDialogs([]);
    // Before the first picture, or the controls would be seen on their way out.
    if (next.kind === 'new') view.shot.set('opening');
    setJourney(next);
  };
  const play = (next: GameSession) => begin(journeyOf(next, 'loaded'));
  const start = (options: NewGame) => begin(journeyOf(createSession(options), 'new'));
  const toTitle = () => begin(wander());

  const outcome = useSelect(session.hud, (hud) => hud.outcome);
  const over = outcome !== null;
  /** What the camera tells of it, and for how long. */
  const lastShot =
    outcome?.kind === 'arrived' || outcome?.kind === 'arrived_red' ? 'arrival' : isFrozen(outcome) ? 'freezing' : null;
  const still = useReadable(view.still);
  const lasts = outcome ? toldIn(outcome, still) : 0;
  // Nobody watches the title for a whole journey, but somebody might leave it open.
  useEffect(() => {
    if (over && !played) setJourney(wander());
  }, [over, played]);

  const ended = played && over;
  /** The end screen waits until the picture has had its moment. */
  const [told, setTold] = useState(false);
  useEffect(() => {
    if (!ended) return;
    // At the pace it was made for.
    session.setSpeed(1);
    if (lastShot) view.shot.set(lastShot);
    return () => {
      setTold(false);
      if (view.shot.get() === lastShot) view.shot.set('play');
    };
  }, [ended, lastShot, session, view]);
  useEffect(() => {
    if (!ended) return;
    const timer = setTimeout(() => setTold(true), lasts);
    return () => clearTimeout(timer);
  }, [ended, lasts]);
  // Behind the last page nobody has to go on suffering.
  useEffect(() => {
    if (told && view.shot.get() === 'freezing') view.shot.set('play');
  }, [told, view]);
  useSkip(ended && !told, () => setTold(true), HELD_MS);

  const shot = useReadable(view.shot);
  const opening = played && shot === 'opening';
  useSkip(opening, () => view.shot.set('play'));

  const broken = useReadable(view.broken);
  const covered = dialogs.length > 0 || (ended && told) || broken;
  const { cramped } = useReadable(layout);
  usePauseWhile(played && (covered || cramped), session);

  useWindowEvent('keydown', (event) => {
    if (played || covered || event.key !== 'F1') return;
    event.preventDefault();
    open('guide');
  });

  // Everywhere, also above a dialog, but not while somebody writes a name.
  useWindowEvent(
    'keydown',
    (event) => {
      if (event.key.toLowerCase() !== 'n' || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
      if (!(event.target instanceof HTMLInputElement) || event.target.type === 'range') toggleSound();
    },
    { capture: true },
  );

  // Space pauses and nothing else. The browser would press the button in focus once the key comes up.
  useWindowEvent('keyup', (event) => {
    if (event.key === ' ' && event.target instanceof HTMLButtonElement) event.preventDefault();
  });

  const shown = (dialog: DialogName) => {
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
        return (
          <Guide
            catalog={session.catalog}
            at={page}
            onClose={() => {
              setPage(null);
              back();
            }}
          />
        );
      case 'offer':
        return <Offering session={session} onClose={back} />;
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
          away={opening || ended}
          saveError={saveError}
          onMenu={() => open('menu')}
          onGuide={(at) => {
            setPage(at);
            open('guide');
          }}
          onOffer={askForLife}
        />
      ) : (
        <Title onOpen={open} onContinue={play} listVersion={dialogs.length} saveError={saveError} />
      )}
      {opening && <Opening beast={session.beastName} />}
      {ended && !told && <Finale outcome={outcome} beast={session.beastName} still={still} />}
      {ended && told && (
        <End
          session={session}
          onTravelOn={() => session.send({ do: 'travel_on' })}
          onTakeUp={play}
          onNew={() => open('new')}
          onHome={toTitle}
        />
      )}
      {/* All of them, so that closing one gives the focus back to the one below. */}
      {dialogs.map((dialog) => (
        <Fragment key={dialog}>{shown(dialog)}</Fragment>
      ))}
      {broken && <Broken session={played ? session : null} onClose={() => view.broken.set(false)} />}
      {cramped && (
        <Dialog title={t.cramped.title} className="cramped-dialog">
          <p>{t.cramped.about}</p>
        </Dialog>
      )}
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
