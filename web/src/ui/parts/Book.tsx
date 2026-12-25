import type { Ending, Named } from '../../generated/types';
import { t } from '../../i18n';
import { clothesOf } from '../art';
import { Sprite } from './Sprite';

interface BookProps {
  names: readonly Named[];
  /** How the encounters ended, in order. */
  deeds: readonly Ending[];
  arrived: boolean;
}

/** The Book of Names: everybody who traveled along, what became of them, and what we did by the road. */
export function Book({ names, deeds, arrived }: BookProps) {
  return (
    <section className="book" aria-label={t.book.title}>
      <h3>{t.book.title}</h3>
      <div className="leaves-of-paper">
        <ol>
          {names.map((named) => (
            <li key={named.id} className={named.fate ? 'gone' : undefined}>
              <Sprite spec={clothesOf({ job: named.trade, look: named.look })} tag="idle" />
              <strong>{named.name}</strong>
              <span>{named.trade ? t.jobs[named.trade].task.toLowerCase() : t.book.noTrade}</span>
              <span>
                {named.fate
                  ? t.book.where(t.book.fates[named.fate], named.leg)
                  : arrived
                    ? t.book.arrived
                    : t.book.left}
              </span>
            </li>
          ))}
        </ol>
        {deeds.map((ending) => (
          <p key={ending}>{t.book.deeds[ending]}</p>
        ))}
      </div>
    </section>
  );
}
