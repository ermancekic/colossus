import type { Hud } from '../../generated/types';
import { t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import type { IconName } from '../parts/Sprite';
import type { Ended } from './Encounter';
import type { Claim } from './slot';
import { comingOf, worstOf } from './War';

interface Chip {
  readonly icon: IconName;
  readonly name: string;
  /** Left out where there is little room. */
  readonly more?: string;
  /** Ticks. */
  readonly left?: number | null;
  /** It cannot wait. */
  readonly alarm?: boolean;
  /** Somebody has to decide before the time is up. */
  readonly asks?: boolean;
  readonly tip?: string;
}

function chipOf(claim: Claim, hud: Hud, beast: string, ended: Ended | null): Chip | null {
  switch (claim) {
    case 'demand':
      return { icon: 'red', name: t.demand.title(beast), left: hud.beast.demand, alarm: true };
    case 'shaking':
      return { icon: 'warning', name: t.bristling.title(beast), left: hud.beast.motion_left, alarm: true };
    case 'raid': {
      const raid = comingOf(hud);
      if (!raid) return null;
      const worst = worstOf(raid.foes);
      return { icon: worst, name: t.war.title[worst], left: raid.ticks, alarm: true };
    }
    case 'tale': {
      const { encounter } = hud;
      return (
        encounter && {
          icon: 'tale',
          name: `${t.tales[encounter.kind].title}: ${t.tale.decide}`,
          left: encounter.left,
          asks: true,
        }
      );
    }
    case 'fork': {
      const { fork } = hud.route;
      if (!fork) return null;
      const chosen = fork.choice === null ? null : fork.options[fork.choice]!.biome;
      if (chosen) return { icon: chosen, name: `${t.fork.chosen}: ${t.lands[chosen].name}` };
      return { icon: 'fork', name: t.fork.name, left: fork.ticks };
    }
    case 'ending':
      return ended && { icon: 'tale', name: t.tales[ended.kind].title, more: t.tale.ended, tip: t.tale.endedAbout };
    case 'hint':
      return null;
  }
}

interface ChipsProps {
  claims: readonly Claim[];
  ended: Ended | null;
  onBring: (claim: Claim) => void;
}

/** What waits for the place below the belt: name and time left. A click brings it to the front. */
export function Chips({ claims, ended, onBring }: ChipsProps) {
  const { session } = useGame();
  const chips = useHud((hud) => claims.map((claim) => chipOf(claim, hud, session.beastName, ended)));
  return chips.map((chip, i) => {
    if (!chip) return null;
    const time = chip.left == null ? null : t.format.span(chip.left);
    return (
      <Button
        key={claims[i]}
        icon={chip.icon}
        className={chip.alarm ? 'chip alarm' : 'chip'}
        tip={chip.tip ?? t.common.bringUp}
        aria-label={[chip.name, chip.more, time].filter(Boolean).join(' ')}
        onClick={() => onBring(claims[i]!)}
      >
        <span>{chip.name}</span>
        {chip.more && <span className="more">{chip.more}</span>}
        {time && <b className={chip.asks ? 'asks' : undefined}>{time}</b>}
      </Button>
    );
  });
}
