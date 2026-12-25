import { GOODS, t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Sprite';

const WOOD = GOODS.indexOf('wood');

/** What a wall of fire behind us costs and brings now, and whether it is possible. */
export function useBurn() {
  return useHud(({ deeds: { burn }, stores }) => ({
    wood: burn.wood,
    has: stores.amounts[WOOD]!,
    gain: burn.gain,
    holds: burn.holds,
    wait: Math.ceil(burn.wait / 10) * 10,
    ready: burn.blocked === null,
  }));
}

/**
 * The last thing that helps when food, strength and lead all go down together:
 * the button with price and gain in one line. `narrow`: only the tip names the key.
 */
export function BurnRoad({ narrow }: { narrow?: boolean }) {
  const { act } = useGame();
  const { wood, has, gain, holds, wait, ready } = useBurn();
  const missing = Math.max(0, wood - has);
  const { number, signed, span, duration } = t.format;
  const about = [
    `${t.burn.name} (L)`,
    t.burn.about,
    holds > 0 && t.burn.holds(holds),
    wait > 0 && t.beast.waits(duration(wait)),
    missing > 0 && t.build.missing(`${number(missing)} ${t.goods.wood}`),
  ];
  return (
    <div className="burn">
      <Button
        icon="burn_road"
        off={!ready}
        tip={about.filter(Boolean).join('\n')}
        aria-label={t.burn.name}
        onClick={() => act({ do: 'burn_road', building: null })}
      >
        {wait > 0 && <b className="seconds">{number(wait / 10)}</b>}
        <span>{narrow ? t.burn.name : `${t.burn.name} (L)`}</span>
      </Button>
      <span className="terms">
        <span className="bad" data-tip={t.goods.wood}>
          <Icon name="wood" />
          <b>{missing > 0 ? `${number(has)}/${number(wood)}` : signed(-wood)}</b>
        </span>
        <span className="good" data-tip={t.tale.frost(gain)}>
          <Icon name="frost_falls" />
          <b>+{span(gain)}</b>
        </span>
      </span>
    </div>
  );
}
