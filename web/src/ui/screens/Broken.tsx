import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { saves, type Result, type SaveEntry } from '../../save';
import type { GameSession } from '../../sim/contract';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';
import { SaveFailed } from '../parts/SaveFailed';

/** Something in the picture does not come back by itself. `session`: the journey, `null` behind the title. */
export function Broken({ session, onClose }: { session: GameSession | null; onClose: () => void }) {
  const [saved, setSaved] = useState<Result<SaveEntry> | null>(null);
  useEffect(() => {
    if (session) void saves.autosave(session).then(setSaved);
  }, [session]);
  // Kept apart from another tab it is saved as well.
  const error = saved && !saved.ok && saved.error !== 'apart' ? saved.error : null;
  return (
    <Dialog title={t.broken.title} className="menu-dialog" unasked onClose={onClose}>
      {error && <SaveFailed error={error} />}
      <p>{saved && !error ? t.broken.about : t.broken.aboutTitle}</p>
      <Button className="large main" icon="load" onClick={() => location.reload()}>
        {t.broken.reload}
      </Button>
    </Dialog>
  );
}
