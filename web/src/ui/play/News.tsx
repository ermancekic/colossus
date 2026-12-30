import { t } from '../../i18n';
import type { SaveError } from '../../save';
import { useGame, useHud } from '../game';
import { useReadable } from '../hooks';
import { Icon } from '../parts/Sprite';
import { inDanger } from './danger';
import type { Detail } from './details';
import { newsOf, subjectOf, type Messages } from './messages';
import { Signs } from './Signs';
import { useTold, worriesOf } from './told';

interface NewsProps {
  messages: Messages;
  saveError: SaveError | null;
  onOpen: (detail: Detail) => void;
}

/** One column below the beast: a sign for everything that wants something, and what has just happened in a line or two. */
export function News({ messages, saveError, onOpen }: NewsProps) {
  const { view } = useGame();
  const told = useTold(saveError, onOpen);
  const danger = useHud(inDanger);
  const news = newsOf(useReadable(messages.list), useHud(worriesOf), danger);
  return (
    <div className="news">
      <Signs told={told} />
      <ul className="messages" aria-live="polite" aria-label={t.common.messages}>
        {news.map((message) => {
          const subject = subjectOf(message);
          const line = (
            <>
              <Icon name={message.icon} />
              <span>{(danger && message.brief) || message.text}</span>
            </>
          );
          return (
            <li key={message.key} className={`message ${message.tone}`} data-tip={message.text}>
              {subject ? (
                <button type="button" onClick={() => view.selection.set(subject)}>
                  {line}
                </button>
              ) : (
                line
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
