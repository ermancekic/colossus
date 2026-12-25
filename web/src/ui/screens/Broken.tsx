import { useEffect } from 'react';
import { t } from '../../i18n';
import { saves } from '../../save';
import type { GameSession } from '../../sim/contract';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';

/** Something in the picture does not come back by itself. `session`: the journey, `null` behind the title. */
export function Broken({ session, onClose }: { session: GameSession | null; onClose: () => void }) {
  useEffect(() => {
    if (session) void saves.autosave(session);
  }, [session]);
  return (
    <Dialog title={t.broken.title} className="menu-dialog" unasked onClose={onClose}>
      <p>{session ? t.broken.about : t.broken.aboutTitle}</p>
      <Button className="large main" icon="load" onClick={() => location.reload()}>
        {t.broken.reload}
      </Button>
    </Dialog>
  );
}
