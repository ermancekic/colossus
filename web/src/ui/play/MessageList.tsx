import type { Event } from '../../generated/types';
import { t } from '../../i18n';
import { useGame } from '../game';
import { useReadable } from '../hooks';
import { Icon } from '../parts/Sprite';
import { subjectOf, type Message, type Messages } from './messages';

const sentence = (message: Message, beast: string): string => {
  if ('reject' in message) return t.rejects(message.reject);
  // All events of one message are of the same kind, which the type of the table cannot express.
  const write = t.events[message.events[0]!.ev] as (events: readonly Event[], beast: string) => string;
  return write(message.events, beast);
};

export function MessageList({ messages }: { messages: Messages }) {
  const { session, view } = useGame();
  const list = useReadable(messages.list);
  return (
    <ul className="messages" aria-live="polite" aria-label={t.common.messages}>
      {list.map((message) => {
        const subject = subjectOf(message);
        const line = (
          <>
            <Icon name={message.icon} />
            <span>{sentence(message, session.beastName)}</span>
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
