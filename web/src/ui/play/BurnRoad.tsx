import type { BurnFuel, BurnHud } from '../../generated/types';
import { GOODS, t } from '../../i18n';
import { useGame, useHud } from '../game';
import { Button } from '../parts/Button';
import { Icon } from '../parts/Sprite';

const WOOD = GOODS.indexOf('wood');

/** What a wall of fire behind us costs and brings now, and whether it is possible. */
export function useBurn() {
  return useHud(({ deeds: { burn }, stores, sky }) => ({
    wood: burn.wood,
    has: stores.amounts[WOOD]!,
    gain: burn.chair ? burn.gain : (burn.fuel?.gain ?? burn.gain),
    holds: burn.holds,
    wait: Math.ceil(burn.wait / 10) * 10,
    fuel: fuelOf(burn),
    /** Ticks after which the fire of a small house is down, 0 if it is as large as any. */
    small: !burn.chair && burn.fuel && burn.fuel.gain < burn.gain ? burn.fuel.ticks : 0,
    ready: canBurn(burn),
    wet: sky.weather?.kind === 'rain' && sky.weather.power > 0,
  }));
}

/** What goes into the fire where there is no wood left: a very good chair, or else one of our houses. */
export const fuelOf = ({ chair, fuel }: BurnHud): BurnFuel | 'chair' | null => (chair ? 'chair' : fuel);

/** The command for it. */
export const burnWith = (fuel: BurnFuel | 'chair' | null) =>
  ({ do: 'burn_road', building: fuel === null || fuel === 'chair' ? null : fuel.id }) as const;

/** With wood, or in real need with one of our houses. */
export const canBurn = ({ blocked, fuel }: BurnHud): boolean => blocked === null || fuel !== null;

/**
 * The last thing that helps when food, strength and lead all go down together:
 * the button with price and gain in one line. Without wood the price is a
 * house or a chair, and the button says which one. `narrow`: only the tip names the key.
 */
export function BurnRoad({ narrow }: { narrow?: boolean }) {
  const { session, act } = useGame();
  const { wood, has, gain, holds, wait, fuel, small, ready, wet } = useBurn();
  const name = fuel ? t.burn.with(fuel) : t.burn.name;
  const missing = Math.max(0, wood - has);
  const { number, signed, span, duration } = t.format;
  const about = [
    `${name} (L)`,
    t.burn.about,
    wet && t.burn.wet,
    fuel && t.burn.instead(fuel),
    small > 0 && t.burn.small(small),
    holds > 0 && t.burn.holds(holds),
    t.burn.dearer(session.catalog.deeds.burn_more),
    wait > 0 && t.beast.waits(duration(wait)),
    !fuel && missing > 0 && t.build.missing(`${number(missing)} ${t.goods.wood}`),
  ];
  return (
    <div className="burn">
      <Button
        icon="burn_road"
        off={!ready}
        tip={about.filter(Boolean).join('\n')}
        aria-label={name}
        onClick={() => act(burnWith(fuel))}
      >
        {wait > 0 && <b className="seconds">{number(wait / 10)}</b>}
        <span>{narrow ? name : `${name} (L)`}</span>
        {holds > 0 && ready && wait === 0 && <b className="crew">{number(holds)}</b>}
      </Button>
      <span className="terms">
        {fuel ? (
          <span className="bad house">
            <Icon name="demolish" />
            <b>{t.burn.fuel(fuel)}</b>
          </span>
        ) : (
          <span className="bad" data-tip={t.goods.wood}>
            <Icon name="wood" />
            <b>{missing > 0 ? `${number(has)}/${number(wood)}` : signed(-wood)}</b>
          </span>
        )}
        <span className="good" data-tip={t.tale.frost(gain)}>
          <Icon name="frost_falls" />
          <b>+{span(gain)}</b>
        </span>
      </span>
    </div>
  );
}
