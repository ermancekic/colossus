import type { Alert } from '../../generated/types';
import { t } from '../../i18n';
import { useGame } from '../game';
import { useReadable } from '../hooks';
import { Icon } from '../parts/Sprite';
import { isWarnedOf, subjectOf, type Messages } from './messages';

/** The newest first. What a warning above says already is not said twice, and what does not fit is left out whole. */
export function MessageList({ messages, alerts }: { messages: Messages; alerts: readonly Alert[] }) {
  const { view } = useGame();
  const list = useReadable(messages.list);
  return (
    <ul className="messages" aria-live="polite" aria-label={t.common.messages}>
      {list
        .filter((message) => !isWarnedOf(message, alerts))
        .map((message) => {
          const subject = subjectOf(message);
          const line = (
            <>
              <Icon name={message.icon} />
              <span>{message.text}</span>
            </>
          );
          return (
            <li key={message.key} className={`message ${message.tone}`}>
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
  );
}
