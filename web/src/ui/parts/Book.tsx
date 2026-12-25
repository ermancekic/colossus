import type { Named } from '../../generated/types';
import { t } from '../../i18n';
import { clothesOf } from '../art';
import { Sprite } from './Sprite';

/** The Book of Names: everybody who travelled along, and what became of them. */
export function Book({ names, arrived }: { names: readonly Named[]; arrived: boolean }) {
  return (
    <section className="book" aria-label={t.book.title}>
      <h3>{t.book.title}</h3>
      <ol>
        {names.map((named) => (
          <li key={named.id} className={named.fate ? 'gone' : undefined}>
            <Sprite spec={clothesOf({ job: named.trade, look: named.look })} tag="idle" />
            <strong>{named.name}</strong>
            <span>{named.trade ? t.jobs[named.trade].task.toLowerCase() : t.book.noTrade}</span>
            <span>
              {named.fate ? t.book.where(t.book.fates[named.fate], named.leg) : arrived ? t.book.arrived : t.book.left}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
