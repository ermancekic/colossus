import { useState } from 'react';
import type { ViewState } from '../../game/view-state';
import { language, languages, useTexts, type Language } from '../../i18n';
import { useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { motion, seenHints, type Motion } from '../settings';

const MOTIONS: readonly Motion[] = ['system', 'full', 'calm'];

/** Everything takes effect at once, visible behind the dialog. */
export function SettingsDialog({ view, onClose }: { view: ViewState; onClose: () => void }) {
  const t = useTexts();
  const [reset, setReset] = useState(false);
  return (
    <Dialog title={t.settings.title} onClose={onClose} className="settings-dialog">
      <Choice
        name={t.settings.language}
        options={(Object.keys(languages) as Language[]).map((id) => ({ value: id, text: languages[id].language }))}
        chosen={useReadable(language)}
        onChoose={language.set}
      />
      <Choice
        name={t.settings.zoom}
        options={[
          { value: -1 as const, text: t.settings.zooms.far },
          { value: 0 as const, text: t.settings.zooms.fit },
          { value: 1 as const, text: t.settings.zooms.near },
        ]}
        chosen={useReadable(view.zoom)}
        onChoose={view.zoom.set}
      />
      <Choice
        name={t.settings.motion}
        options={MOTIONS.map((value) => ({ value, text: t.settings.motions[value] }))}
        chosen={useReadable(motion)}
        onChoose={motion.set}
      />
      <p className="soft">{t.settings.motionAbout}</p>
      <div className="choice">
        <span>{t.settings.hints}</span>
        <div className="row">
          <Button
            onClick={() => {
              seenHints.set([]);
              setReset(true);
            }}
          >
            {t.settings.hintsAgain}
          </Button>
          {reset && <span role="status">{t.settings.hintsReset}</span>}
        </div>
      </div>
    </Dialog>
  );
}

interface ChoiceProps<T> {
  name: string;
  options: readonly { value: T; text: string }[];
  chosen: T;
  onChoose: (value: T) => void;
}

function Choice<T extends string | number>({ name, options, chosen, onChoose }: ChoiceProps<T>) {
  return (
    <div className="choice" role="group" aria-label={name}>
      <span>{name}</span>
      <div className="row">
        {options.map(({ value, text }) => (
          <Button key={value} aria-pressed={value === chosen} onClick={() => onChoose(value)}>
            {text}
          </Button>
        ))}
      </div>
    </div>
  );
}
