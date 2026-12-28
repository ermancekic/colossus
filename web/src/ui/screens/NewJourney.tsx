import { useState } from 'react';
import { ui } from '../../assets/manifest';
import type { Catalog, NewGame } from '../../generated/types';
import { t } from '../../i18n';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { Sprite } from '../parts/Sprite';
import { knownTales } from '../settings';

const LONGEST_NAME = 16;
const LONGEST_SEED = 32;
/** Whatever the pixel font has no picture for. */
const NOT_DRAWN = /[^\u0020-\u017f\u2013\u2014\u2018-\u201e\u2026]/gu;

interface NewJourneyProps {
  catalog: Catalog;
  onStart: (options: NewGame) => void;
  onClose: () => void;
}

export function NewJourney({ catalog, onStart, onClose }: NewJourneyProps) {
  const [name, setName] = useState(() => catalog.beast_names[Math.floor(Math.random() * catalog.beast_names.length)]!);
  const [seed, setSeed] = useState('');
  const beastName = name.trim();
  return (
    <Dialog title={t.newJourney.title} onClose={onClose} className="new-dialog">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (beastName)
            onStart({
              beast_name: beastName,
              seed: seed.trim() || crypto.randomUUID().slice(0, 8),
              known: [...knownTales.get()],
            });
        }}
      >
        <div className="naming">
          <Sprite spec={ui.portrait} tag={beastName ? 'happy' : 'calm'} />
          <label>
            {t.newJourney.name}
            <input
              autoFocus
              value={name}
              maxLength={LONGEST_NAME}
              // The suggestion is selected, so that a name of your own takes its place.
              onFocus={(event) => event.target.select()}
              onChange={(event) => setName(event.target.value.replace(NOT_DRAWN, ''))}
            />
            <span className="soft">{beastName ? t.newJourney.waits(beastName) : t.newJourney.nameless}</span>
          </label>
        </div>
        <div className="row wrap" role="group" aria-label={t.newJourney.suggestions}>
          {catalog.beast_names.map((suggestion) => (
            <Button key={suggestion} aria-pressed={suggestion === beastName} onClick={() => setName(suggestion)}>
              {suggestion}
            </Button>
          ))}
        </div>
        <label>
          {t.newJourney.seed}
          <input value={seed} maxLength={LONGEST_SEED} onChange={(event) => setSeed(event.target.value)} />
          <span className="soft">{t.newJourney.seedAbout}</span>
        </label>
        <div className="row end">
          <Button type="submit" icon="goal" className="large main" data-sound="ui/seal" off={!beastName}>
            {t.newJourney.start}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
