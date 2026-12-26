import { Container, Rectangle, Sprite, Texture } from 'pixi.js';
import { buildingArt, city, type SpriteSpec } from '../../assets/manifest';
import type { BuildingKind } from '../../generated/types';
import type { TextureStore } from '../scene';
import { BOARDS, type PicturePoint } from './building-points';
import { clipOf, type Clip } from './clips';
import { mix, scatter } from './rows';
import { Silhouette } from './silhouette';

/** Bits of `BuildingSlot.Flags`. */
export const WORKING = 1;
const IN_PROGRESS = 2;
/** Has posts, but nobody works there. */
export const LACKS = 4;
export const ROPE_DOWN = 8;

/** Permille of condition below which damage shows. */
const LIGHT_WEAR = 700;
const HEAVY_WEAR = 350;
type Wear = 'light' | 'heavy';
/** The nailed boards within the damage pictures. */
const BOARDS_IN_PICTURE: Record<Wear, Rectangle> = {
  light: new Rectangle(13, 7, 17, 7),
  heavy: new Rectangle(0, 3, 19, 16),
};
const HEAVY_TINT = 0xcbb8bd;

const SPRING_MS = 320;

/** A copy of the texture that can show a part of its picture. */
function cut(texture: Texture, x: number, y: number, width: number, height: number): Texture {
  const frame = new Rectangle(texture.frame.x + x, texture.frame.y + y, width, height);
  return new Texture({ source: texture.source, frame, dynamic: true });
}

/** One building as it is drawn. The town tells it where it stands and what it shows. */
export class Building {
  /** Its middle at the foot, whole pixels. */
  readonly root = new Container();
  readonly #textures: TextureStore;
  readonly #body = new Sprite();
  readonly #scaffold: Sprite;
  readonly #clips: ReadonlyMap<string, Clip>;
  readonly #whole: Texture;
  #silhouette: Silhouette | null = null;
  /** The lower part of the picture that already stands, while it is being built. */
  #grown: Texture | null = null;
  #grownRows = 0;
  #wear: Wear | null = null;
  #damage: Sprite | null = null;
  /** Counts down after it was finished, while it springs into place. */
  #spring = 0;

  col = -1;
  level = -1;
  flags = 0;
  /** Permille. */
  progress = 0;
  condition = 1000;
  smokeAge: number;
  /** -1 shows its picture mirrored. */
  facing: 1 | -1 = 1;
  seen = 0;

  constructor(
    readonly id: number,
    readonly kind: BuildingKind,
    readonly columns: number,
    textures: TextureStore,
  ) {
    const spec: SpriteSpec = buildingArt[kind];
    this.#textures = textures;
    this.#clips = new Map(Object.keys(spec.tags ?? {}).map((tag) => [tag, clipOf(textures, spec, tag)] as const));
    this.#whole = textures.one(spec);
    this.#body.texture = this.#whole;
    this.#body.anchor.set(0.5, 1);
    const scaffold = columns === 2 ? city.scaffold2 : columns === 3 ? city.scaffold3 : city.scaffold4;
    this.#scaffold = new Sprite({ texture: textures.one(scaffold), visible: false });
    this.#scaffold.anchor.set(0.5, 1);
    this.root.addChild(this.#body, this.#scaffold);
    this.smokeAge = scatter(id) * 600;
  }

  get width(): number {
    return this.#whole.width;
  }

  get height(): number {
    return this.#whole.height;
  }

  get finished(): boolean {
    return this.progress >= 1000 && !(this.flags & IN_PROGRESS);
  }

  /** What an edge can be drawn around. */
  get shape(): Sprite {
    return this.finished ? this.#body : this.#scaffold;
  }

  /** Of the finished building. */
  get silhouette(): Silhouette {
    return (this.#silhouette ??= new Silhouette(this.#whole));
  }

  /** Whether its picture is drawn at a point in the space of the town. */
  covers(x: number, y: number): boolean {
    const { root, width, height } = this;
    return this.silhouette.covers(Math.round(x - root.x + width / 2), Math.round(y - root.y + height));
  }

  /** Position of a spot of the picture, in the space of the town. */
  x(point: PicturePoint): number {
    return this.root.x + point.x - this.width / 2;
  }

  y(point: PicturePoint): number {
    return this.root.y + point.y - this.height;
  }

  clip(tag: string): Clip {
    return this.#clips.get(tag)!;
  }

  still(tag: string): Texture {
    return this.clip(tag).frames[0]!;
  }

  /** `null` shows the plain picture. */
  show(texture: Texture | null): void {
    if (this.finished) {
      this.#body.texture = texture ?? this.#whole;
      this.#grown?.destroy();
      this.#grown = null;
      this.#grownRows = 0;
    } else {
      this.#grow();
    }
    this.#scaffold.visible = !this.finished;
    this.#showWear();
  }

  /**
   * Leans by `shift` pixels at the top, more when it is battered. Shearing
   * keeps rows of pixels whole, turning would not. `swell`: how much wider
   * the wind blows it up.
   */
  lean(shift: number, step: number, swell = 0): void {
    const crooked =
      this.finished && this.condition < LIGHT_WEAR
        ? mix(4, 1, this.condition / LIGHT_WEAR) * (this.id % 2 ? 1 : -1)
        : 0;
    this.#body.skew.x = -Math.round(shift + crooked) / this.height;
    this.#spring = Math.max(0, this.#spring - step);
    const part = this.#spring / SPRING_MS;
    const bounce = part * Math.cos(part * 9);
    this.#body.scale.set(this.facing * (1 + swell - 0.1 * bounce), 1 - 0.4 * swell + 0.16 * bounce);
  }

  /** Springs into place, just finished. */
  spring(): void {
    this.#spring = SPRING_MS;
  }

  destroy(): void {
    this.root.destroy({ children: true });
    this.#grown?.destroy();
  }

  /** Shows as many rows of the picture as are built, from the ground up. */
  #grow(): void {
    const { width, height } = this;
    this.#grown ??= cut(this.#whole, 0, 0, width, height);
    const rows = Math.max(1, Math.round((height * this.progress) / 1000));
    if (rows !== this.#grownRows) {
      this.#grownRows = rows;
      this.#grown.frame.y = this.#whole.frame.y + height - rows;
      this.#grown.frame.height = rows;
      this.#grown.update();
    }
    this.#body.texture = this.#grown;
  }

  #showWear(): void {
    const { condition } = this;
    const wear = !this.finished || condition >= LIGHT_WEAR ? null : condition >= HEAVY_WEAR ? 'light' : 'heavy';
    if (wear === this.#wear) return;
    this.#wear = wear;
    this.#body.tint = wear === 'heavy' ? HEAVY_TINT : 0xffffff;
    const spot = BOARDS[this.kind];
    this.#damage?.destroy({ texture: spot !== undefined });
    this.#damage = null;
    if (!wear) return;
    const picture = this.#textures.tag(city.damage, wear)[0]!;
    const { x, y, width, height } = BOARDS_IN_PICTURE[wear];
    this.#damage = this.root.addChild(new Sprite(spot ? cut(picture, x, y, width, height) : picture));
    this.#damage.anchor.set(0.5);
    this.#damage.position.set(
      spot ? spot.x - this.width / 2 : 0,
      Math.round(spot ? spot.y - this.height : -this.height * 0.4),
    );
  }
}
