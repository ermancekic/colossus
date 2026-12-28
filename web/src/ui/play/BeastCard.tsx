import { red, ui } from '../../assets/manifest';
import { GOODS, t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Icon, Sprite } from '../parts/Sprite';
import { DeedButtons } from './Deeds';
import { callsOf } from './Hush';
import { reasonsOf, temperOf, type Reason } from './mood';

const VALUES = ['satiety', 'stamina', 'health'] as const;
const SHOWN_REASONS = 2;

/** Face, mood with its reasons, values and what the player can do for the beast. */
export function BeastCard() {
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
  return (
    <section className="beast-card" aria-label={session.beastName}>
      <button
        type="button"
        className="panel beast-face"
        data-tip={`${t.beast.details(session.beastName)}\n${t.beast.about.mood}`}
        aria-label={t.beast.details(session.beastName)}
        onClick={() => view.selection.set({ type: 'beast' })}
      >
        <span className="blinking">
          <Sprite spec={portrait} tag={temper.face} />
          {temper.face === 'calm' && <Sprite spec={portrait} tag="blink" />}
        </span>
        <span className="beast-words">
          <strong>{session.beastName}</strong>
          <span className={temper.tone === 'poor' ? 'mood lacking' : 'mood'}>{temper.word}</span>
          <Bar
            value={temper.value}
            tone={temper.tone}
            label={temper.measure}
            text={`${temper.word}, ${t.format.percent(temper.value)}`}
          />
        </span>
        <Reasons list={beast.reasons} />
        <span className="values">
          {VALUES.map((value) => (
            <span
              key={value}
              className="value"
              data-tip={[
                `${t.beast[value]} ${t.format.percent(beast[value])}`,
                t.beast.about[value],
                value === 'stamina' && beast.sleepless > 0 && t.hours.slept(session.beastName, beast.sleepless),
              ]
                .filter(Boolean)
                .join('\n')}
            >
              <Icon name={value} />
              <span>{t.beast[value]}</span>
              <Bar value={beast[value]} label={t.beast[value]} text={t.format.percent(beast[value])} />
            </span>
          ))}
        </span>
        {beast.red > 0 && (
          <span className="red" data-tip={`${t.red.stages[beast.stage]}\n${t.red.about[beast.stage]}`}>
            <Icon name="red" />
            <span>{t.red.stages[beast.stage]}</span>
            <Bar value={beast.red} tone="poor" label={t.red.name} text={t.format.percent(beast.red)} />
          </span>
        )}
      </button>
      <Care />
      <DeedButtons />
    </section>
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

/** Feeding, scratching and holding on. What grants a wish or brings a worn out beast to its feet stands out. */
export function Care() {
  const { act } = useGame();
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
  const wait = (ticks: number, about: string) => (ticks > 0 ? t.beast.waits(t.format.duration(ticks)) : about);
  return (
    <div className="care row">
      <Button
        icon="feed"
        calls={(wish === 'snack' || helps.includes('feed')) && 'F'}
        off={feedWait > 0 || !larder}
        tip={`${t.beast.feed} (F)\n${larder ? wait(feedWait, stage >= 2 ? t.red.feedAbout : t.beast.feedAbout) : t.beast.nothingToFeed}`}
        onClick={() => act({ do: 'feed' })}
      >
        {t.beast.feed}
      </Button>
      <Button
        icon="scratch"
        data-teach="scratch"
        calls={(wish === 'scratch' || helps.includes('scratch')) && 'S'}
        off={petWait > 0}
        tip={`${t.beast.pet} (S)\n${wait(petWait, t.beast.petAbout)}`}
        onClick={() => act({ do: 'pet' })}
      >
        {t.beast.pet}
      </Button>
      <Button
        icon="brace"
        calls={hide && 'X'}
        aria-pressed={bracing}
        tip={`${bracing ? t.beast.release : t.beast.brace} (X)\n${t.beast.braceAbout}`}
        onClick={() => act({ do: 'brace', on: !bracing })}
      >
        {bracing ? t.beast.release : t.beast.brace}
      </Button>
    </div>
  );
}
