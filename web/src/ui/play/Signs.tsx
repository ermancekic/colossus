import { t } from '../../i18n';
import { Icon } from '../parts/Sprite';
import type { Told } from './told';

/** All that is to be read about one of them, for whoever asks. */
const wordsOf = ({ text, remedy, about }: Told): string => [text, remedy, about].filter(Boolean).join('\n');

/** The same in one breath, for whoever has it read out: every line ends like a sentence, but none of them twice. */
const spoken = (one: Told): string => wordsOf(one).replaceAll(/([.!?])?\n/g, (_, end: string = '.') => `${end} `);

/** Below the beast: a small sign for everything that wants something from us. The words come on asking, and a click leads there. */
export function Signs({ told }: { told: readonly Told[] }) {
  if (told.length === 0) return null;
  return (
    <ul className="signs" aria-label={t.common.worries}>
      {told.map((one) => (
        <li key={one.key}>
          <button
            type="button"
            className={`sign level-${one.level}`}
            aria-label={spoken(one)}
            data-tip={wordsOf(one)}
            onClick={one.onShow}
          >
            <Icon name={one.icon} />
            {one.mark && <b>{one.mark}</b>}
            {one.bar && <i className="patience" style={{ width: `${one.bar.value / 10}%` }} />}
          </button>
        </li>
      ))}
    </ul>
  );
}
