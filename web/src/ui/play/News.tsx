import type { SaveError } from '../../save';
import { useHud } from '../game';
import { useReadable } from '../hooks';
import { Alerts, Asides, useAlerts } from './Alerts';
import { inDanger } from './danger';
import type { Detail } from './details';
import { MessageList } from './MessageList';
import { digestOf, type Messages } from './messages';

interface NewsProps {
  messages: Messages;
  /** Warnings at once. */
  most: number;
  saveError: SaveError | null;
  /** The road can be set on fire elsewhere. */
  burning: boolean;
  onOpen: (detail: Detail) => void;
}

/** One column below the beast: what needs attention, and what has just happened as far as there is room. In danger only the worst of it. */
export function News({ messages, most, saveError, burning, onOpen }: NewsProps) {
  const danger = useHud(inDanger);
  const told = digestOf(useAlerts(), useReadable(messages.list), { danger, most, button: !burning });
  return (
    <div className={danger ? 'news brief' : 'news'}>
      <Alerts alerts={told.alerts} brief={danger} saveError={saveError} burning={burning} onOpen={onOpen} />
      <MessageList messages={told.messages} brief={danger} />
      {!danger && <Asides />}
    </div>
  );
}
