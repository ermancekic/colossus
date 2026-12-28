import { useState } from 'react';
import type { ViewState } from '../../game/view-state';
import { t } from '../../i18n';
import { LOUDEST, sounds, type Bus, type SoundName } from '../../sound';
import { forgetNews, useReadable } from '../hooks';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { Slider } from '../parts/Slider';
import { caution, learnedSteps, motion, seenHints, toggleSound, volumes, type Motion } from '../settings';

const ZOOMS = [
  { value: -1, text: t.settings.zooms.far },
  { value: 0, text: t.settings.zooms.fit },
  { value: 1, text: t.settings.zooms.near },
] as const;
const MOTIONS: readonly Motion[] = ['system', 'full', 'calm'];
/** Each slider lets hear what it is about. The music is there already. */
const BUSES: readonly (readonly [Bus, SoundName | null])[] = [
  ['music', null],
  ['world', 'town/hammer'],
  ['ui', 'ui/tap'],
];

/** Everything takes effect at once, visible behind the dialog. */
export function SettingsDialog({ view, onClose }: { view: ViewState; onClose: () => void }) {
  const [reset, setReset] = useState(false);
  // Not every step looks different on every screen.
  const steps = useReadable(view.zooms);
  return (
    <Dialog title={t.settings.title} onClose={onClose} className="settings-dialog">
      <Loudness />
      <Choice
        name={t.settings.zoom}
        options={ZOOMS.filter(({ value }) => steps.includes(value))}
        chosen={useReadable(view.zoom)}
        onChoose={view.zoom.set}
      />
      <Choice
        name={t.settings.danger}
        options={[
          { value: 'slow', text: t.settings.dangers.slow },
          { value: 'keep', text: t.settings.dangers.keep },
        ]}
        chosen={useReadable(caution) ? 'slow' : 'keep'}
        onChoose={(value) => caution.set(value === 'slow')}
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
              learnedSteps.set([]);
              forgetNews();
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

function Loudness() {
  const now = useReadable(volumes);
  return (
    <>
      <Choice
        name={t.settings.sound}
        options={[
          { value: 'on', text: t.settings.sounds.on },
          { value: 'off', text: t.settings.sounds.off },
        ]}
        chosen={now.on ? 'on' : 'off'}
        onChoose={(value) => (value === 'on') !== now.on && toggleSound()}
      />
      <div className="loudness">
        {BUSES.map(([bus, sample]) => (
          <Slider
            key={bus}
            name={t.settings.buses[bus]}
            value={now[bus]}
            most={LOUDEST}
            text={t.format.percent((1000 * now[bus]) / LOUDEST)}
            off={!now.on}
            onChange={(value) => {
              // Whoever moves a slider wants to hear something.
              volumes.set({ ...now, on: true, [bus]: value });
              if (sample) sounds.play(sample);
            }}
          />
        ))}
      </div>
    </>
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
