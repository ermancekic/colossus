/**
 * Pictures of the manifest for the interface. Every picture and every
 * animation becomes one image, frames side by side, and is known to CSS as
 * `--art-<file>` or `--art-<file>-<tag>`, with `-` instead of `/`.
 */
import {
  buildingArt,
  city,
  clothes,
  fighters,
  iconSheets,
  improvedArt,
  people,
  red,
  scenes,
  sites,
  ui,
  uiWar,
  type SpriteSpec,
} from '../assets/manifest';
import type { ResidentInfo } from '../generated/types';
import { drawStandIn, loadPicture } from '../world/textures';

/** What somebody looks like, by trade and face. Show it with the tag `idle`. */
export const clothesOf = ({ job, look }: Pick<ResidentInfo, 'job' | 'look'>): SpriteSpec =>
  clothes[`${job ?? 'idle'}-${look}`]!;

/** Clothes and faces only: the interface shows people standing. */
const portraits = [...Object.values(people), ...Object.values(fighters)].map((spec) => ({
  ...spec,
  tags: { idle: spec.tags!.idle! },
}));

const name = (spec: SpriteSpec, tag?: string) =>
  `--art-${spec.file.replaceAll('/', '-')}${tag === undefined ? '' : `-${tag}`}`;

/** Where the picture itself lies. */
export const fileUrl = ({ file }: SpriteSpec) => `${import.meta.env.BASE_URL}assets/${file}.png`;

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

/** Everything CSS knows already, or will in a moment. */
const known = new Set<string>();

async function publish(spec: SpriteSpec): Promise<void> {
  const { style } = document.documentElement;
  const tags = (spec.tags ? Object.entries(spec.tags) : [[undefined, 1] as const]).filter(
    ([tag]) => !known.has(name(spec, tag)),
  );
  if (tags.length === 0) return;
  for (const [tag] of tags) known.add(name(spec, tag));
  const picture = await loadPicture(spec).catch(() => null);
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

/** What only a few pages show comes when they are opened, and only the animations they need. */
export async function loadArt(figures: readonly { spec: SpriteSpec; tag?: string }[]): Promise<void> {
  const tags = new Map<string, { spec: SpriteSpec; tags: Record<string, number> }>();
  for (const { spec, tag } of figures) {
    if (!tags.has(spec.file)) tags.set(spec.file, { spec, tags: {} });
    if (tag) tags.get(spec.file)!.tags[tag] = spec.tags![tag]!;
  }
  await Promise.all(
    [...tags.values()].map(({ spec, tags: wanted }) => publish(spec.tags ? { ...spec, tags: wanted } : spec)),
  );
}

export async function loadInterfaceArt(): Promise<void> {
  const groups = [
    ui,
    uiWar,
    iconSheets,
    buildingArt,
    improvedArt,
    portraits,
    scenes,
    { portrait: red.portrait, mark: sites.mark, rope: city.rope },
  ];
  await Promise.all(groups.flatMap((group): SpriteSpec[] => Object.values(group)).map(publish));
  const face = document.documentElement.style.getPropertyValue(name(ui.portrait, 'happy'));
  document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = face.slice('url('.length, -1);
}
