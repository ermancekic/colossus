import type { Command, DeedsHud } from '../../generated/types';
import { t } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import type { IconName } from '../parts/Sprite';
import { buildingKinds } from './tables';

interface Deed {
  id: 'bleed' | 'goad' | 'offer';
  icon: IconName;
  /** One word, for the small button. */
  word: string;
  gives: string;
  takes: string;
  /** Ticks until it can be done again, 0 if ready. */
  wait: number;
  /** What keeps it from being done at all. */
  why: string | null;
  /** Offering a life is a question of its own and has no command here. */
  command?: Command;
}

/** `broken`: it stands, but is damaged or not finished yet. */
export type AltarState = 'works' | 'broken' | 'gone';

export const altarOf = (session: GameSession, { altar }: DeedsHud): AltarState =>
  altar ? 'works' : buildingKinds(session).has('altar') ? 'broken' : 'gone';

/** The three deeds at the altar with their price, `null` without an altar. One that does not work says so. */
function useDeeds(session: GameSession): readonly Deed[] | null {
  const now = useHud(({ deeds }) => ({
    altar: altarOf(session, deeds),
    food: deeds.bleed_food,
    health: deeds.bleed_health,
    bleed: Math.ceil(deeds.bleed_wait / 10) * 10,
    goad: Math.ceil(deeds.goad_wait / 10) * 10,
    offer: Math.ceil(deeds.offer_wait / 10) * 10,
  }));
  if (now.altar === 'gone') return null;
  const why = now.altar === 'broken' ? t.deeds.broken : null;
  const { deeds } = session.catalog;
  return [
    {
      id: 'bleed',
      icon: 'bleed',
      word: t.deeds.words.bleed,
      gives: t.deeds.bleedGives(now.food),
      takes: t.deeds.bleedTakes(now.health),
      wait: now.bleed,
      why,
      command: { do: 'bleed' },
    },
    {
      id: 'goad',
      icon: 'goad',
      word: t.deeds.words.goad,
      gives: t.deeds.goadGives(deeds.goad_speed, deeds.goad_ticks),
      takes: t.deeds.goadTakes(deeds.goad_health),
      wait: now.goad,
      why,
      command: { do: 'goad' },
    },
    {
      id: 'offer',
      icon: 'offer',
      word: t.deeds.words.offer,
      gives: t.deeds.offerGives,
      takes: t.deeds.offerTakes,
      wait: now.offer,
      why,
    },
  ];
}

/** Everything that is to be said about a deed. */
const about = (deed: Deed): string =>
  [
    t.deeds[deed.id],
    `+ ${deed.gives}`,
    `\u2212 ${deed.takes}`,
    t.deeds.also[deed.id],
    ...(deed.why ? [deed.why] : deed.wait > 0 ? [t.beast.waits(t.format.duration(deed.wait))] : []),
  ].join('\n');

/** Near the beast, below what is good for it. */
export function DeedButtons() {
  const { session, act, askForLife } = useGame();
  const deeds = useDeeds(session);
  if (!deeds) return null;
  return (
    <div className="deeds row">
      {deeds.map((deed) => (
        <Button
          key={deed.id}
          icon={deed.icon}
          off={deed.why !== null || deed.wait > 0}
          tip={about(deed)}
          aria-label={t.deeds[deed.id]}
          onClick={() => (deed.command ? act(deed.command) : askForLife())}
        >
          {deed.wait > 0 && <b className="seconds">{t.format.number(Math.ceil(deed.wait / 10))}</b>}
          {deed.word}
        </Button>
      ))}
    </div>
  );
}

/** At the altar itself, with gain and price in one line each. */
export function DeedList() {
  const { session, act, askForLife } = useGame();
  const deeds = useDeeds(session);
  return deeds?.map((deed) => (
    <div key={deed.id} className="deed">
      <Button
        icon={deed.icon}
        off={deed.why !== null || deed.wait > 0}
        tip={about(deed)}
        onClick={() => (deed.command ? act(deed.command) : askForLife())}
      >
        <span>{t.deeds[deed.id]}</span>
        {deed.wait > 0 && <span className="wait">{t.format.duration(deed.wait)}</span>}
      </Button>
      <p>
        <span className="cause good">
          <b>+</b> {deed.gives}
        </span>{' '}
        <span className="cause bad">
          <b>{'\u2212'}</b> {deed.takes}
        </span>
      </p>
    </div>
  ));
}
