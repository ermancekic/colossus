import { t } from '../../i18n';
import type { SaveError } from '../../save';
import { Icon } from './Sprite';

/** Says why something about saves did not work. */
export function SaveFailed({ error, className = '' }: { error: SaveError; className?: string }) {
  return (
    <p className={`${className} state lacking`} role="status">
      <Icon name="warning" />
      {t.saves.errors[error]}
    </p>
  );
}
