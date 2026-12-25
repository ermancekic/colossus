import type { SaveError } from '../../save';
import { Alerts, useAlerts } from './Alerts';
import type { Detail } from './details';
import { MessageList } from './MessageList';
import type { Messages } from './messages';

interface NewsProps {
  messages: Messages;
  /** Warnings at once. */
  most: number;
  saveError: SaveError | null;
  /** The road can be set on fire elsewhere. */
  burning: boolean;
  onOpen: (detail: Detail) => void;
}

/** One column below the beast: what needs attention, and what has just happened as far as there is room. */
export function News({ messages, most, saveError, burning, onOpen }: NewsProps) {
  const alerts = useAlerts(most);
  return (
    <div className="news">
      <Alerts alerts={alerts} saveError={saveError} burning={burning} onOpen={onOpen} />
      <MessageList messages={messages} alerts={alerts} />
    </div>
  );
}
