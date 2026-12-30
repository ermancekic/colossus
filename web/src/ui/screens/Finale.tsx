import { isFrozen } from '../../game/ending';
import type { Outcome } from '../../generated/types';
import { t } from '../../i18n';

/** The last picture of a journey, before the numbers: where it ended, in large letters. */
export function Finale({ outcome, beast, still }: { outcome: Outcome; beast: string; still: boolean }) {
  const { kind, record } = outcome;
  const frozen = isFrozen(outcome);
  // As long as it still moves there is nothing to say.
  if (frozen && !still) return null;
  const alive = record.book.filter((named) => !named.fate).map((named) => named.name);
  const [title, line] = frozen ? t.frozen(beast, alive) : t.finale[kind](beast, alive);
  return (
    <main className={kind === 'arrived' ? 'opening' : frozen ? 'opening frozen' : 'opening dark'}>
      <h1>
        <b>{title}</b>
      </h1>
      <p>{line}</p>
    </main>
  );
}
