/**
 * Pictures of the manifest for the interface. Every picture and every
 * animation becomes one image, frames side by side, and is known to CSS as
 * `--art-<file>` or `--art-<file>-<tag>`, with `-` instead of `/`.
 */
import { buildings, fighters, people, red, ui, uiRed, uiWar, war, type SpriteSpec } from '../assets/manifest';
import type { BuildingKind, ResidentInfo } from '../generated/types';
import { drawStandIn, loadPicture } from '../world/textures';

const { guardhouse, nest, ballista, kettle } = war;
export const buildingArt: Record<BuildingKind, SpriteSpec> = { ...buildings, guardhouse, nest, ballista, kettle };

/** What somebody looks like, by trade and face. Show it with the tag `idle`. */
export const clothesOf = ({ job, look }: Pick<ResidentInfo, 'job' | 'look'>): SpriteSpec =>
  job === 'guard' || job === 'bowman' ? fighters[`${job}-${look}`]! : people[`${job ?? 'idle'}-${look}`]!;

/** Clothes and faces only: the interface shows people standing. */
const portraits = [...Object.values(people), ...Object.values(fighters)].map((spec) => ({
  ...spec,
  tags: { idle: spec.tags!.idle! },
}));

const name = (spec: SpriteSpec, tag?: string) =>
  `--art-${spec.file.replace('/', '-')}${tag === undefined ? '' : `-${tag}`}`;

export const artUrl = (spec: SpriteSpec, tag?: string) => `var(${name(spec, tag)})`;

/** Draws `frames` pictures side by side, enlarged without blurring. */
async function strip(
  spec: SpriteSpec,
  frames: number,
  scale: number,
  draw: (context: CanvasRenderingContext2D, frame: number) => void,
): Promise<string> {
  const canvas = document.createElement('canvas');
  canvas.width = spec.w * frames * scale;
  canvas.height = spec.h * scale;
  const context = canvas.getContext('2d')!;
  context.imageSmoothingEnabled = false;
  context.scale(scale, scale);
  for (let i = 0; i < frames; i++) draw(context, i);
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve));
  return `url(${URL.createObjectURL(blob!)})`;
}

async function publish(spec: SpriteSpec): Promise<void> {
  const { style } = document.documentElement;
  const picture = await loadPicture(spec).catch(() => null);
  const tags = spec.tags ? Object.entries(spec.tags) : [[undefined, 1] as const];
  const scale = spec === ui.cursor ? 2 : 1;
  await Promise.all(
    tags.map(async ([tag, frames]) => {
      const from = picture?.sheet?.meta.frameTags.find((t) => t.name === tag)?.from ?? 0;
      const url = await strip(spec, frames, scale, (context, i) => {
        if (!picture?.image) return drawStandIn(context, spec, i * spec.w, 0);
        const { x, y } = picture.sheet?.frames[from + i]!.frame ?? { x: 0, y: 0 };
        context.drawImage(picture.image, x, y, spec.w, spec.h, i * spec.w, 0, spec.w, spec.h);
      });
      style.setProperty(name(spec, tag), url);
    }),
  );
}

export async function loadInterfaceArt(): Promise<void> {
  const groups = [ui, uiRed, uiWar, buildingArt, portraits, { portrait: red.portrait }];
  await Promise.all(groups.flatMap((group): SpriteSpec[] => Object.values(group)).map(publish));
  const face = document.documentElement.style.getPropertyValue(name(ui.portrait, 'happy'));
  document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = face.slice('url('.length, -1);
}
