import type { CSSProperties } from 'react';
import { ICONS_GAME, ICONS_MENU, ui, type SpriteSpec } from '../../assets/manifest';
import { artUrl } from '../art';

interface SpriteProps {
  spec: SpriteSpec;
  tag?: string;
  /** Milliseconds for one round through the frames of the tag. Stands still without it. */
  round?: number;
  className?: string;
  style?: CSSProperties;
}

/** Decoration for the eye only; the words next to it say the same. */
export function Sprite({ spec, tag, round, className = '', style }: SpriteProps) {
  const frames = (tag && spec.tags?.[tag]) || 1;
  return (
    <i
      aria-hidden
      className={`sprite ${round && frames > 1 ? 'moving' : ''} ${className}`}
      style={
        {
          width: spec.w,
          height: spec.h,
          backgroundImage: artUrl(spec, tag),
          '--strip': `${-spec.w * frames}px`,
          '--frames': frames,
          '--round': `${round ?? 0}ms`,
          ...style,
        } as CSSProperties
      }
    />
  );
}

export type IconName = (typeof ICONS_GAME)[number] | (typeof ICONS_MENU)[number];

export function Icon({ name, className }: { name: IconName; className?: string }) {
  const sheet = (ICONS_GAME as readonly string[]).includes(name) ? ui.iconsGame : ui.iconsMenu;
  return <Sprite spec={sheet} tag={name} className={className} />;
}
