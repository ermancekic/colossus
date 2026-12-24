import { memo, useEffect, useRef } from 'react';
import { GOODS, useTexts } from '../../i18n';
import { useHud } from '../game';
import { Bar } from '../parts/Bar';
import { Icon } from '../parts/Sprite';
import type { Detail } from './details';

/** A number that jumps when it grows. */
const Count = memo(function Count({ value }: { value: number }) {
  const t = useTexts();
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
  const t = useTexts();
  const { amounts, trend, used, capacity } = useHud((hud) => ({
    ...hud.stores,
    trend: hud.stores.trend.map((tenths) => Math.round(tenths / 10)),
  }));
  const people = useHud(({ people: p }) => ({ count: p.count, beds: p.beds, idle: p.idle, ground: p.on_ground }));
  return (
    <section className="panel stores-card">
      <button type="button" className="goods" data-tip={`${t.stores.title} (V)`} onClick={() => onOpen('stores')}>
        {GOODS.map((good, i) => (
          <span key={good} className="amount" aria-label={`${t.format.number(amounts[i]!)} ${t.goods[good]}`}>
            <Icon name={good} />
            <Count value={amounts[i]!} />
            <span className={trend[i]! < 0 ? 'trend down' : 'trend up'}>
              {trend[i] !== 0 && t.format.signed(trend[i]!)}
            </span>
          </span>
        ))}
        <span className="space">
          <Icon name="weight" />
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
      <button
        type="button"
        className="people"
        data-tip={`${t.people.title} (L)\n${t.people.idle(people.idle)}, ${t.people.onGround(people.ground)}`}
        onClick={() => onOpen('people')}
      >
        <span aria-label={t.people.count(people.count)}>
          <Icon name="people" />
          <strong>{t.format.number(people.count)}</strong>
        </span>
        <span aria-label={t.people.beds(people.beds)}>
          <Icon name="bed" />
          <strong>{t.format.number(people.beds)}</strong>
        </span>
        <span aria-label={t.people.idle(people.idle)}>
          <Icon name="idle" />
          <strong>{t.format.number(people.idle)}</strong>
        </span>
      </button>
    </section>
  );
}
