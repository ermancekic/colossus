import { t } from '../../i18n';

/** A new journey begins high in the clouds: only its name, until the beast is reached. */
export function Opening({ beast }: { beast: string }) {
  return (
    <main className="opening">
      <h1>
        {t.opening.title} <b>{beast}</b>
      </h1>
      <p>{t.opening.line}</p>
      <p className="skip">{t.opening.skip}</p>
    </main>
  );
}
