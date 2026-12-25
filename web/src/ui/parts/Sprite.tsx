import type { CSSProperties } from 'react';
import {
  ICONS_GAME,
  ICONS_MENU,
  ICONS_RED,
  ICONS_WAR,
  ICONS_WAY,
  ui,
  uiRed,
  uiWar,
  type SpriteSpec,
} from '../../assets/manifest';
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

export type IconName =
  | (typeof ICONS_GAME)[number]
  | (typeof ICONS_MENU)[number]
  | (typeof ICONS_WAY)[number]
  | (typeof ICONS_RED)[number]
  | (typeof ICONS_WAR)[number];

/** Where an icon is drawn. The first sheet that has it counts. */
const SHEETS: readonly SpriteSpec[] = [ui.iconsGame, ui.iconsMenu, ui.iconsWay, uiRed.iconsRed, uiWar.iconsWar];

export function Icon({ name, className }: { name: IconName; className?: string }) {
  return <Sprite spec={SHEETS.find((sheet) => name in sheet.tags!)!} tag={name} className={className} />;
}
