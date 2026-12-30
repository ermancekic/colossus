import { t } from '../../i18n';
import type { DialogName } from '../App';
import { inOwnWindow, quit } from '../desktop';
import { Button } from '../parts/Button';
import { Dialog } from '../parts/Dialog';

interface MenuProps {
  onOpen: (dialog: DialogName) => void;
  onHome: () => void;
  onClose: () => void;
}

export function Menu({ onOpen, onHome, onClose }: MenuProps) {
  return (
    <Dialog title={t.menu.title} onClose={onClose} className="menu-dialog">
      <Button className="large main" icon="play" autoFocus onClick={onClose}>
        {t.menu.resume}
      </Button>
      <Button className="large" icon="save" onClick={() => onOpen('saves')}>
        {`${t.menu.save} / ${t.menu.load}`}
      </Button>
      <Button className="large" icon="settings" onClick={() => onOpen('settings')}>
        {t.title.settings}
      </Button>
      <Button className="large" icon="help" onClick={() => onOpen('guide')}>
        {t.title.guide}
      </Button>
      <Button className="large" icon="back" onClick={onHome}>
        {t.menu.toTitle}
      </Button>
      {inOwnWindow && (
        <Button className="large" icon="close" onClick={quit}>
          {t.title.quit}
        </Button>
      )}
      <p className="soft">{t.menu.toTitleAbout}</p>
    </Dialog>
  );
}
