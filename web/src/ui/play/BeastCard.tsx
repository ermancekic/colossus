import { red, ui } from '../../assets/manifest';
import type { Cause } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Button } from '../parts/Button';
import { Icon, Sprite } from '../parts/Sprite';
import { DeedButtons } from './Deeds';
import { faceOf, moodWord } from './mood';

const VALUES = ['satiety', 'stamina', 'health'] as const;
const SHOWN_CAUSES = 2;

/** Face, mood with its reasons, values and what the player can do for the beast. */
export function BeastCard() {
  const { session, view } = useGame();
  const face = useHud((hud) => faceOf(hud.beast, hud.alerts));
  const beast = useHud(({ beast: b }) => ({
    satiety: Math.round(b.satiety / 10) * 10,
    stamina: Math.round(b.stamina / 10) * 10,
    health: Math.round(b.health / 10) * 10,
    mood: Math.round(b.mood / 10) * 10,
    causes: b.causes.slice(0, SHOWN_CAUSES),
    red: Math.ceil(b.red / 10) * 10,
    stage: b.stage,
  }));
  const mood = t.beast.moods[moodWord(beast.mood)]!;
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
          <Sprite spec={portrait} tag={face} />
          {face === 'calm' && <Sprite spec={portrait} tag="blink" />}
        </span>
        <span className="beast-words">
          <strong>{session.beastName}</strong>
          <span className="mood">{mood}</span>
          <Bar value={beast.mood} label={t.beast.mood} text={t.format.percent(beast.mood)} />
        </span>
        <Causes causes={beast.causes} />
        <span className="values">
          {VALUES.map((value) => (
            <span
              key={value}
              className="value"
              data-tip={`${t.beast[value]} ${t.format.percent(beast[value])}\n${t.beast.about[value]}`}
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

export function Causes({ causes }: { causes: readonly Cause[] }) {
  return (
    <span className="causes">
      {causes.length === 0 && <span className="soft">{t.beast.noReasons}</span>}
      {causes.map(({ cause, weight }) => (
        <span key={cause} className={weight >= 0 ? 'cause good' : 'cause bad'}>
          <b>{weight >= 0 ? '+' : '\u2212'}</b> {t.causes[cause][weight >= 0 ? 0 : 1]}
        </span>
      ))}
    </span>
  );
}

/** Feeding, scratching and holding on. The one that grants a wish stands out. */
export function Care() {
  const { act } = useGame();
  const { feedWait, petWait, bracing, wish, stage } = useHud(({ beast }) => ({
    feedWait: Math.ceil(beast.feed_wait / 10) * 10,
    petWait: Math.ceil(beast.pet_wait / 10) * 10,
    bracing: beast.bracing,
    wish: beast.wish?.wish,
    stage: beast.stage,
  }));
  const wait = (ticks: number, about: string) => (ticks > 0 ? t.beast.waits(t.format.duration(ticks)) : about);
  return (
    <div className="care row">
      <Button
        icon="feed"
        className={wish === 'snack' ? 'wanted' : ''}
        off={feedWait > 0}
        tip={`${t.beast.feed} (F)\n${wait(feedWait, stage >= 2 ? t.red.feedAbout : t.beast.feedAbout)}`}
        onClick={() => act({ do: 'feed' })}
      >
        {t.beast.feed}
      </Button>
      <Button
        icon="scratch"
        className={wish === 'scratch' ? 'wanted' : ''}
        off={petWait > 0}
        tip={`${t.beast.pet} (S)\n${wait(petWait, t.beast.petAbout)}`}
        onClick={() => act({ do: 'pet' })}
      >
        {t.beast.pet}
      </Button>
      <Button
        icon="brace"
        aria-pressed={bracing}
        tip={`${bracing ? t.beast.release : t.beast.brace} (X)\n${t.beast.braceAbout}`}
        onClick={() => act({ do: 'brace', on: !bracing })}
      >
        {bracing ? t.beast.release : t.beast.brace}
      </Button>
    </div>
  );
}
