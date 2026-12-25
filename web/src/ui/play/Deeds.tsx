import type { Command, DeedsHud } from '../../generated/types';
import { t, type AltarTrouble } from '../../i18n';
import type { GameSession } from '../../sim/contract';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import type { IconName } from '../parts/Sprite';
import { buildingIds, buildingKinds } from './tables';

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

/** How it is with the altar, `null` if the deeds can be done there. */
export function altarTrouble(session: GameSession, { altar }: DeedsHud): AltarTrouble | null {
  if (altar) return null;
  if (!buildingKinds(session).has('altar')) return 'gone';
  const standing = buildingIds(session)
    .map((id) => session.building(id))
    .find((info) => info?.kind === 'altar');
  return standing && standing.progress < 1000 ? 'unfinished' : 'broken';
}

/** The three deeds at the altar with their price, `null` without a finished one. A broken one says so. */
function useDeeds(session: GameSession): readonly Deed[] | null {
  const now = useHud(({ deeds }) => ({
    trouble: altarTrouble(session, deeds),
    food: deeds.bleed_food,
    health: deeds.bleed_health,
    bleed: Math.ceil(deeds.bleed_wait / 10) * 10,
    goad: Math.ceil(deeds.goad_wait / 10) * 10,
    offer: Math.ceil(deeds.offer_wait / 10) * 10,
  }));
  if (now.trouble === 'gone' || now.trouble === 'unfinished') return null;
  const why = now.trouble && t.deeds.broken;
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
