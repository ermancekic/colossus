import { red, ui } from '../../assets/manifest';
import { GOODS, t } from '../../i18n';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Icon, Sprite, type IconName } from '../parts/Sprite';
import { DeedButtons } from './Deeds';
import { callsOf } from './Hush';
import { reasonsOf, temperOf, type Reason } from './mood';

const VALUES = ['satiety', 'stamina', 'health'] as const;
/** So many reasons for its mood fit into a tip. */
const SHOWN_REASONS = 4;

/** Its face, and four bars that need no words. What each of them means is told on asking. */
export function BeastCard({ onLog }: { onLog: () => void }) {
  const { session, view } = useGame();
  const temper = useHud(temperOf);
  const beast = useHud(({ beast: b, alerts, sky }) => ({
    satiety: Math.round(b.satiety / 10) * 10,
    stamina: Math.round(b.stamina / 10) * 10,
    health: Math.round(b.health / 10) * 10,
    reasons: reasonsOf(b, alerts, sky.weather?.kind).slice(0, SHOWN_REASONS),
    sleepless: sky.sleepless,
    red: Math.ceil(b.red / 10) * 10,
    stage: b.stage,
  }));
  const portrait = beast.stage >= 2 ? red.portrait : ui.portrait;
  const { percent } = t.format;
  return (
    <section className="beast-card" aria-label={session.beastName}>
      <button
        type="button"
        className="panel beast-face"
        data-tip={t.beast.details(session.beastName)}
        aria-label={t.beast.details(session.beastName)}
        onClick={() => view.selection.set({ type: 'beast' })}
      >
        <span className="portrait">
          <span className="blinking">
            <Sprite spec={portrait} tag={temper.face} />
            {temper.face === 'calm' && <Sprite spec={portrait} tag="blink" />}
          </span>
          <strong className="beast-name">{session.beastName}</strong>
        </span>
        <span className="vitals">
          <Vital
            icon="mood"
            value={temper.value}
            tone={temper.tone}
            name={temper.measure}
            text={`${temper.word}, ${percent(temper.value)}`}
            tip={[
              `${temper.word} ${percent(temper.value)}`,
              ...beast.reasons.map(({ sign, text }) => `${SIGNS[sign]} ${text}`),
            ]}
          />
          {VALUES.map((value) => (
            <Vital
              key={value}
              icon={value}
              value={beast[value]}
              name={t.beast[value]}
              text={percent(beast[value])}
              tip={[
                `${t.beast[value]} ${percent(beast[value])}`,
                t.beast.about[value],
                value === 'stamina' && beast.sleepless > 0 && t.hours.slept(session.beastName, beast.sleepless),
              ]}
            />
          ))}
          {beast.red > 0 && (
            <Vital
              icon="red"
              value={beast.red}
              tone="poor"
              name={t.red.name}
              text={`${t.red.stages[beast.stage]}, ${percent(beast.red)}`}
              tip={[`${t.red.stages[beast.stage]} ${percent(beast.red)}`, t.red.about[beast.stage]]}
            />
          )}
        </span>
      </button>
      <div className="row">
        <Care />
        <Button icon="book" className="log-button" tip={`${t.log.title} (J)\n${t.log.about}`} onClick={onLog} />
      </div>
      <DeedButtons />
    </section>
  );
}

interface VitalProps {
  icon: IconName;
  /** Permille. */
  value: number;
  tone?: 'good' | 'fair' | 'poor';
  name: string;
  /** What the bar says to somebody who cannot see it. */
  text: string;
  tip: readonly (string | false | undefined)[];
}

function Vital({ icon, value, tone, name, text, tip }: VitalProps) {
  return (
    <span className="vital" data-tip={tip.filter(Boolean).join('\n')}>
      <Icon name={icon} />
      <Bar value={value} tone={tone} label={name} text={text} />
    </span>
  );
}

const SIGNS = { good: '+', bad: '\u2212', none: '?' };

export function Reasons({ list }: { list: readonly Reason[] }) {
  return (
    <span className="causes">
      {list.map(({ cause, sign, text }) => (
        <span key={cause} className={`cause ${sign}`}>
          <b>{SIGNS[sign]}</b> {text}
        </span>
      ))}
    </span>
  );
}

/** Feeding, scratching and holding on. What grants a wish, brings a worn out beast to its feet or has just been advised stands out. */
export function Care() {
  const { act, named } = useGame();
  const { feedWait, petWait, bracing, wish, helps, stage } = useHud(({ beast }) => ({
    feedWait: Math.ceil(beast.feed_wait / 10) * 10,
    petWait: Math.ceil(beast.pet_wait / 10) * 10,
    bracing: beast.bracing,
    wish: beast.wish?.wish,
    helps: beast.helps,
    stage: beast.stage,
  }));
  const hide = useHud((hud) => callsOf(hud).includes('brace'));
  const larder = useHud((hud) => hud.stores.amounts[GOODS.indexOf('food')]! > 0);
  const advised = useReadable(named);
  const wait = (ticks: number, about: string) => (ticks > 0 ? t.beast.waits(t.format.duration(ticks)) : about);
  return (
    <div className="care row">
      <Button
        icon="feed"
        calls={(wish === 'snack' || helps.includes('feed') || (advised.includes('F') && larder)) && 'F'}
        off={feedWait > 0 || !larder}
        aria-label={t.beast.feed}
        tip={`${t.beast.feed}\n${larder ? wait(feedWait, stage >= 2 ? t.red.feedAbout : t.beast.feedAbout) : t.beast.nothingToFeed}`}
        onClick={() => act({ do: 'feed' })}
      >
        <kbd>F</kbd>
      </Button>
      <Button
        icon="scratch"
        data-teach="scratch"
        calls={(wish === 'scratch' || helps.includes('scratch') || advised.includes('S')) && 'S'}
        off={petWait > 0}
        aria-label={t.beast.pet}
        tip={`${t.beast.pet}\n${wait(petWait, t.beast.petAbout)}`}
        onClick={() => act({ do: 'pet' })}
      >
        <kbd>S</kbd>
      </Button>
      <Button
        icon="brace"
        calls={(hide || (advised.includes('X') && !bracing)) && 'X'}
        aria-pressed={bracing}
        aria-label={bracing ? t.beast.release : t.beast.brace}
        tip={`${bracing ? t.beast.release : t.beast.brace}\n${t.beast.braceAbout}`}
        onClick={() => act({ do: 'brace', on: !bracing })}
      >
        <kbd>X</kbd>
      </Button>
    </div>
  );
}
