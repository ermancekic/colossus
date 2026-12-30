import { useEffect, useState } from 'react';
import { ui } from '../../assets/manifest';
import { t } from '../../i18n';
import { saves, type SaveEntry, type SaveError } from '../../save';
import type { GameSession } from '../../sim/contract';
import type { DialogName } from '../App';
import { inOwnWindow, quit } from '../desktop';
import { Button } from '../parts/Button';
import { Icon, Sprite } from '../parts/Sprite';
import { walkButtons } from '../parts/walk';

interface TitleProps {
  onOpen: (dialog: DialogName) => void;
  onContinue: (session: GameSession) => void;
  /** Changes whenever saves may have changed. */
  listVersion: number;
  /** The journey that was just left could not be saved. */
  saveError: SaveError | null;
}

/** Name above, choices below, the walking beast in between. */
export function Title({ onOpen, onContinue, listVersion, saveError }: TitleProps) {
  const [last, setLast] = useState<SaveEntry | null>(null);
  useEffect(() => {
    let current = true;
    void saves.latest().then((result) => {
      if (current && result.ok) setLast(result.value);
    });
    return () => void (current = false);
  }, [listVersion]);

  const resume = async (entry: SaveEntry) => {
    const result = await saves.load(entry.id);
    if (result.ok) onContinue(result.value);
    else onOpen('saves');
  };
  return (
    <main className="title-screen">
      <h1 aria-label="Colossus">
        <Sprite spec={ui.logo} />
      </h1>
      <nav onKeyDown={walkButtons}>
        {last && (
          <span className={last.stretch === undefined ? undefined : 'trail'}>
            <Button
              className="large main"
              icon="play"
              tip={`${t.title.continueAbout(last.leg + 1, last.people)}\n${t.format.clock(last.tick)}, ${t.format.date(last.savedAt)}`}
              onClick={() => void resume(last)}
            >
              {last.stretch === undefined
                ? t.title.continue(last.beastName)
                : t.title.takeUp(last.beastName, last.stretch + 1)}
            </Button>
          </span>
        )}
        <Button className={last ? 'large' : 'large main'} icon="goal" onClick={() => onOpen('new')}>
          {t.title.newJourney}
        </Button>
        <Button className="large" icon="load" onClick={() => onOpen('saves')}>
          {t.title.saves}
        </Button>
        <Button className="large" icon="settings" onClick={() => onOpen('settings')}>
          {t.title.settings}
        </Button>
        <Button className="large" icon="help" onClick={() => onOpen('guide')}>
          {t.title.guide}
        </Button>
        {inOwnWindow && (
          <Button className="large" icon="close" onClick={quit}>
            {t.title.quit}
          </Button>
        )}
      </nav>
      {saveError && (
        <p className="panel state lacking" role="status">
          <Icon name="warning" />
          {t.saves.errors[saveError]}
        </p>
      )}
    </main>
  );
}
