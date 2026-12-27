import type { Aftermath, Ending, Named } from '../../generated/types';
import { t } from '../../i18n';
import { clothesOf } from '../art';
import { Sprite } from './Sprite';

interface BookProps {
  names: readonly Named[];
  /** Names from the book of another town. */
  carried: number;
  /** How the encounters ended, in order. */
  deeds: readonly Ending[];
  /** What became of the calves we fed, in order. */
  calves: readonly Aftermath[];
  arrived: boolean;
}

/** The Book of Names: everybody who traveled along, what became of them, and what we did by the road. */
export function Book({ names, carried, deeds, calves, arrived }: BookProps) {
  const lines = linesOf(deeds, calves);
  return (
    <section className="book" aria-label={t.book.title}>
      <h3>{t.book.title}</h3>
      <div className="leaves-of-paper">
        <ol>
          {names.map((named) => (
            <li key={named.id} className={named.fate && named.fate !== 'came_in_spring' ? 'gone' : undefined}>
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
        {carried > 0 && <p className="carried">{t.book.carried(carried)}</p>}
        {lines.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
    </section>
  );
}

/** A line for every encounter. One of them has a story that goes on. */
export function linesOf(deeds: readonly Ending[], calves: readonly Aftermath[]): string[] {
  const ends = calves.values();
  return deeds.map((ending) => {
    const end = ending === 'calf_fed' ? ends.next().value : undefined;
    return [t.book.deeds[ending], end && t.book.calves[end]].filter(Boolean).join(' ');
  });
}
