import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from './Sprite';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  icon?: IconName;
  /** Shown while the mouse or the keyboard focus is on it. The first line is the title. */
  tip?: string;
  /** Looks and reads as disabled, but can still be focused, so that the tip can say why. */
  off?: boolean;
  /** The key for it. It hops on the button for as long as this is the thing to do. */
  calls?: string | false;
  children?: ReactNode;
}

export function Button({ icon, tip, off, calls, onClick, className = '', children, ...rest }: ButtonProps) {
  return (
    <button
      type="button"
      {...rest}
      className={`button ${className}`}
      aria-label={rest['aria-label'] ?? (children ? undefined : tip?.split('\n')[0])}
      aria-disabled={off || undefined}
      data-tip={tip}
      onClick={off ? undefined : onClick}
    >
      {icon && <Icon name={icon} />}
      {typeof children === 'string' ? <span>{children}</span> : children}
      {calls && <Call letter={calls} />}
    </button>
  );
}

/** What is chosen has a golden edge. What calls has a shape of its own, or both would look the same. */
export const Call = ({ letter }: { letter: string }) => (
  <kbd className="call" aria-hidden="true">
    {letter}
  </kbd>
);
