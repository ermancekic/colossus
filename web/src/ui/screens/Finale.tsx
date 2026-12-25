import type { Outcome } from '../../generated/types';
import { t } from '../../i18n';

/** The last picture of a journey, before the numbers: where it ended, in large letters. */
export function Finale({ outcome: { kind, record }, beast }: { outcome: Outcome; beast: string }) {
  const alive = record.book.filter((named) => !named.fate).map((named) => named.name);
  const [title, line] = t.finale[kind](beast, alive);
  return (
    <main className={kind === 'arrived' ? 'opening' : 'opening dark'}>
      <h1>
        <b>{title}</b>
      </h1>
      <p>{line}</p>
    </main>
  );
}
