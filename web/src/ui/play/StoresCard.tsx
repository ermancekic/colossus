import { memo, useEffect, useRef } from 'react';
import type { Good } from '../../generated/types';
import { GOODS, t } from '../../i18n';
import { useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Icon } from '../parts/Sprite';
import type { Detail } from './details';

/** A number that jumps when it grows. */
const Count = memo(function Count({ value }: { value: number }) {
  const before = useRef(value);
  const rose = value > before.current;
  useEffect(() => {
    before.current = value;
  });
  return (
    <strong key={value} className={rose ? 'rose' : undefined}>
      {t.format.number(value)}
    </strong>
  );
});

/** Goods with their trend, storage space, people and beds. */
export function StoresCard({ onOpen }: { onOpen: (detail: Detail) => void }) {
  const { amounts, trend, used, capacity, foodLasts } = useHud((hud) => ({
    ...hud.stores,
    foodLasts: Math.round(hud.stores.food_lasts / 100) * 100,
    trend: hud.stores.trend.map((tenths) => Math.round(tenths / 10)),
  }));
  const foodLow = useHud((hud) => hud.alerts.some(({ code }) => code === 'food_low'));
  const people = useHud(({ people: p }) => ({ count: p.count, beds: p.beds, idle: p.idle, ground: p.on_ground }));
  const ill = useHud(({ fever }) => fever?.ill ?? null);
  const about = (good: Good, i: number) => {
    const change = trend[i] === 0 ? '' : `, ${t.stores.perMinute(t.format.signed(trend[i]!))}`;
    const lasts = good === 'food' && amounts[i]! > 0 ? `\n${t.stores.lasts(foodLasts)}` : '';
    return `${t.stores.amount(amounts[i]!, good)}${change}\n${t.stores.about[good]}${lasts}`;
  };
  return (
    <section className="panel stores-card">
      <button type="button" className="goods" data-tip={`${t.stores.title} (I)`} onClick={() => onOpen('stores')}>
        {GOODS.map((good, i) => (
          <span
            key={good}
            className={
              good !== 'food' ? 'amount' : amounts[i] === 0 ? 'amount none' : foodLow ? 'amount low' : 'amount'
            }
            aria-label={t.stores.amount(amounts[i]!, good)}
            data-tip={about(good, i)}
          >
            <Icon name={good} />
            <Count value={amounts[i]!} />
            {trend[i] !== 0 && (
              <span className={trend[i]! < 0 ? 'trend down' : 'trend up'}>{t.format.signed(trend[i]!)}</span>
            )}
          </span>
        ))}
        <span className="space" data-tip={`${t.stores.space}\n${t.stores.spaceAbout}`}>
          <span>{t.stores.short}</span>
          <Bar
            value={(used * 1000) / Math.max(1, capacity)}
            tone={used >= capacity ? 'poor' : 'fair'}
            label={t.stores.space}
            text={`${used}/${capacity}`}
          />
          <span>
            {t.format.number(used)}/{t.format.number(capacity)}
          </span>
        </span>
      </button>
      <button type="button" className="people" onClick={() => onOpen('people')}>
        <span
          aria-label={t.people.count(people.count)}
          data-tip={`${t.people.count(people.count)}\n${t.people.onGround(people.ground)}`}
        >
          <Icon name="people" />
          <strong>{t.format.number(people.count)}</strong>
        </span>
        <span
          aria-label={t.people.beds(people.beds)}
          className={people.beds < people.count ? 'short' : undefined}
          data-tip={`${t.people.bedsFor(people.beds, people.count)}\n${t.people.bedsAbout}`}
        >
          <Icon name="bed" />
          <strong>{t.format.number(people.beds)}</strong>
        </span>
        <span
          aria-label={t.people.builders(people.idle)}
          data-tip={`${t.people.idle(people.idle)}\n${t.people.idleAbout}`}
        >
          <Icon name="idle" />
          {/* While somebody is ill there is no room for the word. */}
          <strong>{ill === null ? t.people.builders(people.idle) : t.format.number(people.idle)}</strong>
        </span>
        {ill !== null && (
          <span
            className={ill > 0 ? 'short' : undefined}
            aria-label={t.fever.count(ill)}
            data-tip={`${t.fever.count(ill)}\n${t.fever.countAbout}`}
          >
            <Icon name="ill" />
            <strong>{t.format.number(ill)}</strong>
          </span>
        )}
      </button>
    </section>
  );
}
