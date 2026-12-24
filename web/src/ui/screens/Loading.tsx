import { useTexts } from '../../i18n';
import { Surface } from '../Surface';

/** Before the pictures are there, so it has to do without them. */
export function Loading({ part = 0, failed = false }: { part?: number; failed?: boolean }) {
  const t = useTexts();
  return (
    <Surface>
      <div className="loading" role="status">
        <p>{failed ? t.loadingFailed : t.loading}</p>
        {!failed && <progress value={part} max={1} />}
      </div>
    </Surface>
  );
}
