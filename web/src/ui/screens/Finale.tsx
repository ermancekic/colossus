import type { OutcomeKind } from '../../generated/types';
import { t } from '../../i18n';

/** The last picture of a journey, before the numbers: where it ended, in large letters. */
export function Finale({ kind, beast }: { kind: OutcomeKind; beast: string }) {
  const [title, line] = t.finale[kind](beast);
  return (
    <main className={kind === 'arrived' ? 'opening' : 'opening dark'}>
      <h1>
        <b>{title}</b>
      </h1>
      <p>{line}</p>
    </main>
  );
}
