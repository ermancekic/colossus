import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Icon, type IconName } from './Sprite';

export interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'disabled'> {
  icon?: IconName;
  /** Shown while the mouse or the keyboard focus is on it. The first line is the title. */
  tip?: string;
  /** Looks and reads as disabled, but can still be focused, so that the tip can say why. */
  off?: boolean;
  children?: ReactNode;
}

export function Button({ icon, tip, off, onClick, className = '', children, ...rest }: ButtonProps) {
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
    </button>
  );
}
