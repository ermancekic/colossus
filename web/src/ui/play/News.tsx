import type { SaveError } from '../../save';
import { Alerts, useAlerts } from './Alerts';
import { MessageList } from './MessageList';
import type { Messages } from './messages';

interface NewsProps {
  messages: Messages;
  /** Warnings at once. */
  most: number;
  saveError: SaveError | null;
}

/** One column below the beast: what needs attention, and what has just happened as far as there is room. */
export function News({ messages, most, saveError }: NewsProps) {
  const alerts = useAlerts(most);
  return (
    <div className="news">
      <Alerts alerts={alerts} saveError={saveError} />
      <MessageList messages={messages} alerts={alerts} />
    </div>
  );
}
