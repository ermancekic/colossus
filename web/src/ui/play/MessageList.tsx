import { t } from '../../i18n';
import { useGame } from '../game';
import { Icon } from '../parts/Sprite';
import { subjectOf, type Message } from './messages';

/** What has just happened, the newest first. `brief`: one line each, the rest on asking. */
export function MessageList({ messages, brief }: { messages: readonly Message[]; brief: boolean }) {
  const { view } = useGame();
  return (
    <ul className="messages" aria-live="polite" aria-label={t.common.messages}>
      {messages.map((message) => {
        const subject = subjectOf(message);
        const line = (
          <>
            <Icon name={message.icon} />
            <span>{(brief && message.brief) || message.text}</span>
          </>
        );
        return (
          <li key={message.key} className={`message ${message.tone}`} data-tip={brief ? message.text : undefined}>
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
