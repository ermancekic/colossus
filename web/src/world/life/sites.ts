import { Container, Sprite, Texture } from 'pixi.js';
import { fx, sites as siteArt, type SpriteSpec } from '../../assets/manifest';
import { Head, SITESLOT_STRIDE, SiteSlot } from '../../generated/layout';
import { BIOME, SITE_KIND, type Biome, type SiteKind } from '../../generated/types';
import { tints } from '../land/dusk';
import { LANDS, LANDSCAPES } from '../land/lands';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';
import { put } from '../war/turned';
import { CRUMB_OF_SITE, type Effects } from './effects';
import { Mirage } from './mirage';
import { approach, clamp } from '../math';

const MARKED = 1;
const BUSY = 4;
const MIRAGE = 8;
const DRIFTS = 16;
/** Rows of water above the road from which on we are in a deep. */
const DEEP = 60;

/** Which picture of `fx/flotsam` it is, by look: a crate or a beam, a barrel, a roll of cloth or a letter in a bottle. */
const FLOTSAM: Partial<Record<SiteKind, readonly [number, number]>> = {
  grove: [0, 1],
  berries: [2, 2],
  herbs: [4, 3],
};
/** Whose feet are on the ground of the sea: they stand still while everything else bobs. */
const STANDS: ReadonlySet<SpriteSpec> = new Set([
  siteArt['grove-sea-1'],
  siteArt['berries-sea-1'],
  siteArt['herbs-sea-1'],
]);

/** Trees and bushes this close to a foot tremble when it comes down, for this long. */
const SHAKE_REACH = 130;
const SHAKE_MS = 900;

const BAR_WIDTH = 26;
/** Milliseconds in which the wind blows the sand off what a storm has left, and between two handfuls of it. */
const BARED_MS = 4200;
const BLOWN_MS = 90;
/** Units behind the border at which its board stands, clear of the signpost. */
const BOARD = 84;
/** A camp this close is the one that people join from. */
const PASSING = 330;
/** Bars of trees hang in front of them, higher up they would cross the beast's face. */
const TALLEST_BAR = 42;
/** When the beast lies down its muzzle is lower than this, and what stands there has its bar on the ground. */
const HEAD_DOWN = -84;
const HEAD = { back: 104, ahead: 18 } as const;
/** Its light at night, from the middle of the foot of the picture. */
const CAMPFIRE = { x: 1, y: -9, radius: 58, color: 0xff9a3c } as const;
const INK = 0x231a2b;
const BAR_COLOR: Record<SiteKind, number> = {
  grove: 0xe6cf93,
  berries: 0xe8785a,
  rock: 0xaebabb,
  herbs: 0x76c1ae,
  travellers: 0xf7b733,
};

export interface Site {
  readonly id: number;
  readonly kind: SiteKind;
  readonly body: Sprite;
  readonly width: number;
  readonly height: number;
  /** Units from the beast's centre. */
  readonly x: number;
  readonly marked: boolean;
  readonly amount: number;
}

class View implements Site {
  readonly root = new Container();
  readonly body = new Sprite();
  readonly flag = new Sprite();
  readonly bar = new Container();
  readonly barFill = new Sprite(Texture.WHITE);
  /** What there is of it if there is nothing. */
  mirage: Mirage | null = null;
  /** The picture of a single thing that drifts by. */
  drifts = -1;
  /** Rows above the walking line at which it floats. */
  up = 0;
  x = 0;
  worldX = 0;
  marked = false;
  amount = 0;
  /** Part of the flag that is raised. */
  raised = 0;
  stage = -1;
  seen = 0;
  /** The part of it that looks out of the sand while the wind digs it up, and how much that is, 0..1. */
  dug: Texture | null = null;
  bared = 1;
  /** How hard a foot has shaken it, and how long ago. */
  shaken = 0;
  shakenFor = SHAKE_MS;

  constructor(
    readonly id: number,
    readonly kind: SiteKind,
    readonly land: Biome,
    readonly spec: SpriteSpec,
    /** Its fire, if it is a camp. */
    readonly camp: Clip | null,
  ) {
    this.body.anchor.set(spec.at[0] / spec.w, spec.at[1] / spec.h);
    this.root.addChild(this.body);
    const frame = new Sprite({ texture: Texture.WHITE, tint: INK });
    frame.setSize(BAR_WIDTH + 2, 5);
    this.barFill.tint = BAR_COLOR[kind];
    this.barFill.position.set(1, 1);
    this.bar.addChild(frame, this.barFill);
  }

  get width(): number {
    return this.spec.w;
  }

  get height(): number {
    return this.spec.h;
  }
}

/** What there has to be. A grove looks different in every landscape, everything else may look the same in all of them. */
type Common = `${Exclude<SiteKind, 'grove' | 'travellers'>}-${0 | 1}` | 'travellers' | `grove-meadow-${0 | 1}`;
const PICTURES: Readonly<Record<Common, SpriteSpec> & Partial<Record<string, SpriteSpec>>> = siteArt;

/**
 * What a site looks like: `<kind>-<land>-<look>` if the manifest has it for
 * this landscape, otherwise what is the same in all of them. A grove that is
 * still missing is one of the meadow.
 */
export function pictureOf(kind: SiteKind, land: Biome, variant: number): SpriteSpec {
  const look = variant % 2 ? 1 : 0;
  return (
    PICTURES[`${kind}-${land}-${look}`] ??
    PICTURES[`${kind}-${look}`] ??
    PICTURES[kind] ??
    PICTURES[`grove-meadow-${look}`]
  );
}

/** What has roots bends in the wind. */
const BENDS: readonly SiteKind[] = ['grove', 'berries', 'herbs'];
/** Radians to which a full wind bends it, and milliseconds from one leaf to the next that a gust tears off. */
const BENT = 0.15;
const TORN_MS = 260;

/** Its trees have leaves that fall when somebody shakes them. */
const sheds = ({ kind, land }: View): boolean => kind === 'grove' && LANDS[land].leaves > 0;

export class Sites {
  /** Site whose bar is shown even when nobody works there. */
  pointed = 0;

  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #views = new Map<number, View>();
  readonly #things = new Container();
  /** Those that somebody has seen through, at their world position. */
  readonly #fading = new Map<Mirage, number>();
  /** What a storm has left on the road and nobody has seen yet. */
  readonly #buried = new Set<number>();
  readonly #flags = new Container();
  readonly #bars = new Container();
  readonly #flag: Clip;
  /** At the fork ahead and at the one just passed. */
  readonly #signs: readonly [Sprite, Sprite];
  /** Right behind them, where the land that begins there has something to say. */
  readonly #boards: readonly [Sprite, Sprite];
  #pass = 0;
  /** Footfalls that have been felt already. */
  #steps = 0;

  constructor(scene: Scene, effects: Effects) {
    this.#scene = scene;
    this.#effects = effects;
    this.#flag = clipOf(scene.textures, siteArt.mark, 'wave');
    const sign = () => this.#things.addChild(new Sprite(scene.textures.one(siteArt.signpost)));
    this.#signs = [sign(), sign()];
    this.#boards = [this.#things.addChild(new Sprite()), this.#things.addChild(new Sprite())];
    // Behind everything that lies on the path.
    scene.layers.behind.addChildAt(this.#things, 0);
    scene.layers.front.addChildAt(this.#flags, 0);
    scene.layers.front.addChild(this.#bars);
  }

  update(moment: Moment): void {
    const { current } = moment.frame;
    const at = current[Head.SitesAt]!;
    const count = current[Head.SitesLen]!;
    this.#pass++;
    this.#things.tint = tints.wayside;
    for (const [mirage, x] of this.#fading) this.#dissolve(mirage, x, moment);
    for (let i = 0; i < count; i++) this.#show(moment, at + i * SITESLOT_STRIDE);
    if (this.#views.size > count) {
      for (const view of this.#views.values()) if (view.seen !== this.#pass) this.#remove(view);
    }
    this.#tremble(moment);
    const start = current[Head.LegStart]! / 1000;
    const end = current[Head.LegEnd]! / 1000;
    const goal = current[Head.GoalX]! / 1000;
    this.#stand(this.#signs[0], end < goal ? end : null, moment.beastX);
    this.#stand(this.#signs[1], start > 0 ? start : null, moment.beastX);
    this.#tell(this.#boards[0], end < goal ? current[Head.NextBiome]! : -1, end, moment.beastX);
    this.#tell(this.#boards[1], start > 0 ? current[Head.Biome]! : -1, start, moment.beastX);
  }

  /** A storm has left it there. */
  bare(id: number): void {
    this.#buried.add(id);
  }

  get(id: number): Site | undefined {
    return this.#views.get(id);
  }

  at(x: number, y: number): Site | null {
    for (const view of this.#views.values()) {
      const high = y + view.up;
      // Low bushes are hard to hit, so leave some room above them.
      if (high <= 8 && Math.abs(x - view.x) <= view.width / 2 + 3 && high > -Math.max(view.height, 34)) return view;
    }
    return null;
  }

  /** The camp the beast is just passing. */
  camp(): Site | null {
    for (const view of this.#views.values()) {
      if (view.kind === 'travellers' && Math.abs(view.x) < PASSING) return view;
    }
    return null;
  }

  /** Somebody at `x` struck: lets crumbs fly out of the nearest site, and tells what it was. */
  strike(x: number, y: number, direction: number): SiteKind | null {
    let nearest: View | null = null;
    for (const view of this.#views.values()) {
      if (Math.abs(view.x - x) < view.width && (!nearest || Math.abs(view.x - x) < Math.abs(nearest.x - x))) {
        nearest = view;
      }
    }
    if (!nearest) return null;
    this.#effects.crumbs(CRUMB_OF_SITE[nearest.kind], x + direction * 7, y - 6, direction, 3);
    if (sheds(nearest) && Math.random() < 0.5) {
      this.#effects.leaves(nearest.x, -nearest.height * 0.55, nearest.width * 0.7, 14, 1);
    }
    return nearest.kind;
  }

  destroy(): void {
    for (const box of [this.#things, this.#flags, this.#bars]) box.destroy({ children: true });
  }

  /** `land`: which one begins at `x`, -1 if that is not known yet. */
  #tell(sprite: Sprite, land: number, x: number, beastX: number): void {
    const board = LANDSCAPES[land]?.board ?? null;
    if (board) put(sprite, this.#scene.textures.one(board));
    this.#stand(sprite, board && x + BOARD, beastX);
  }

  /** `null` takes it away. */
  #stand(sprite: Sprite, worldX: number | null, beastX: number): void {
    const { left, right } = this.#scene;
    sprite.visible = worldX !== null && worldX - beastX > left - sprite.width && worldX - beastX < right + sprite.width;
    if (worldX !== null)
      sprite.position.set(this.#scene.groundX(worldX), -this.#scene.water.surface(worldX - beastX, true));
  }

  #show(moment: Moment, row: number): void {
    const { current } = moment.frame;
    const id = current[row + SiteSlot.Id]!;
    let view = this.#views.get(id);
    if (!view) view = this.#add(id, current, row);
    view.seen = this.#pass;

    const worldX = current[row + SiteSlot.X]! / 1000;
    const flags = current[row + SiteSlot.Flags]!;
    view.x = worldX - moment.beastX;
    view.worldX = worldX;
    view.marked = (flags & MARKED) !== 0;
    view.amount = current[row + SiteSlot.Amount]!;
    const onScreen = view.x > this.#scene.left - view.width && view.x < this.#scene.right + view.width;
    view.root.visible = onScreen;
    view.raised = approach(view.raised, view.marked ? 1 : 0, moment.realDt / 180);
    // In a deep it would stand among our houses, and nobody pushes off there anyway.
    view.flag.visible = onScreen && view.raised > 0 && this.#scene.water.level < DEEP;
    const pointed = this.pointed === id;
    view.bar.visible = onScreen && view.amount > 0 && ((flags & BUSY) !== 0 || pointed);
    if (!onScreen) return;

    const x = this.#scene.groundX(worldX);
    view.up = this.#scene.water.surface(view.x, STANDS.has(view.spec) && view.drifts < 0);
    view.root.position.set(x, -view.up);
    this.#deplete(view, current[row + SiteSlot.Max]!);
    if (flags & MIRAGE) {
      if (!view.mirage) view.root.addChild((view.mirage = new Mirage(view.body.texture)).view);
      view.mirage.show(moment.clock + 900 * id, tints.wayside, this.#scene.calm);
      view.body.renderable = false;
    }
    if (view.bared < 1) this.#dig(view, moment.dt);
    if (view.camp) {
      const burns = view.amount > 0;
      view.body.texture = burns ? frameAt(view.camp, moment.clock) : this.#scene.textures.tag(view.spec, 'gone')[0]!;
      const { x: at, y, radius, color } = CAMPFIRE;
      if (burns)
        this.#scene.lamps.shine(view.x + at, y, radius, color, 0.9 + 0.1 * Math.sin(moment.clock * 0.012 + id));
    }
    if (view.flag.visible) {
      view.flag.texture = frameAt(this.#flag, moment.clock + id * 90);
      // Beside the site, because in front of red berries nobody would see it.
      view.flag.position.set(x - view.width / 2 - 7, 3 + Math.round((1 - view.raised) * 12) - view.up);
      view.flag.alpha = view.raised;
    }
    if (view.bar.visible) {
      const part = clamp(view.amount / Math.max(1, current[row + SiteSlot.Max]!), 0, 1);
      view.barFill.setSize(Math.max(1, Math.round(part * BAR_WIDTH)), 3);
      const { nose } = this.#scene.beast;
      const covered = nose.y > HEAD_DOWN && view.x > nose.x - HEAD.back && view.x < nose.x + HEAD.ahead;
      const high = covered ? 5 : -Math.min(view.height, TALLEST_BAR) - 9;
      view.bar.position.set(x - Math.round(BAR_WIDTH / 2) - 1, high - view.up);
    }
  }

  /** It comes out of the sand from the top down, and what lay on it blows away. */
  #dig(view: View, dt: number): void {
    view.bared = approach(view.bared, 1, dt / BARED_MS);
    const { body, width, height } = view;
    const whole = this.#scene.textures.tag(view.spec, 'full')[0]!;
    view.dug ??= new Texture({ source: whole.source, frame: whole.frame.clone(), dynamic: true });
    view.dug.frame.height = Math.max(1, Math.round(height * view.bared));
    view.dug.update();
    body.texture = view.bared < 1 ? view.dug : whole;
    if (Math.random() * BLOWN_MS > dt) return;
    this.#effects.sand(view.x, -view.dug.height * Math.random(), 0.7 * width, 4);
    this.#effects.dust(view.x, 2, width, 1);
  }

  /** A foot comes down close by or the wind blows: the crowns sway, and a few leaves let go. */
  #tremble({ beastX, dt, clock }: Moment): void {
    const { footfall } = this.#scene.beast;
    const fresh = footfall.count > this.#steps;
    this.#steps = footfall.count;
    for (const view of this.#views.values()) {
      view.shakenFor += dt;
      const away = Math.abs(view.x + beastX - footfall.x);
      if (fresh && away < SHAKE_REACH && !this.#scene.calm) {
        view.shaken = footfall.force * (1 - away / SHAKE_REACH);
        view.shakenFor = 0;
        if (sheds(view) && view.stage === 0) {
          const leaves = Math.round(view.shaken * 4 * Math.random() + 0.3);
          this.#effects.leaves(view.x, -view.height * 0.5, view.width * 0.8, view.height * 0.3, leaves);
        }
      }
      const left = Math.max(0, 1 - view.shakenFor / SHAKE_MS);
      const wind = BENDS.includes(view.kind) ? this.#scene.weather.blows(view.x) : 0;
      const flutters = this.#scene.calm ? 1 : 1 + 0.25 * Math.sin(clock * 0.009 + view.id);
      view.body.skew.x = 0.075 * view.shaken * left * left * Math.sin(view.shakenFor * 0.03) - BENT * wind * flutters;
      if (wind < -0.6 && sheds(view) && view.stage < 2 && Math.random() * TORN_MS < dt) {
        this.#effects.leaves(view.x, -view.height * 0.5, view.width * 0.8, view.height * 0.4, 1);
      }
    }
  }

  /** Shows by the picture how much is left, with a small burst when it changes. */
  #deplete(view: View, max: number): void {
    if (view.camp) return;
    const stage = view.amount <= 0 ? 2 : view.amount * 2 <= max ? 1 : 0;
    if (stage === view.stage) return;
    if (view.drifts >= 0) {
      // It is there, or it is in the boat.
      view.body.texture = this.#scene.textures.tag(fx.flotsam, 'thing')[view.drifts]!;
      view.body.visible = stage < 2;
      view.stage = stage;
      return;
    }
    if (view.stage >= 0) {
      this.#effects.dust(view.x, 2, view.width, 8);
      if (sheds(view)) this.#effects.leaves(view.x, -view.height * 0.4, view.width, 30, 12);
      this.#effects.crumbs(CRUMB_OF_SITE[view.kind], view.x, -10, 0, 12);
    }
    view.stage = stage;
    view.body.texture = this.#scene.textures.tag(view.spec, (['full', 'half', 'empty'] as const)[stage]!)[0]!;
  }

  #add(id: number, buffer: Int32Array, row: number): View {
    const kind = SITE_KIND[buffer[row + SiteSlot.Kind]!]!;
    const land = BIOME[buffer[row + SiteSlot.Biome]!]!;
    const variant = buffer[row + SiteSlot.Variant]!;
    const drifts = buffer[row + SiteSlot.Flags]! & DRIFTS ? (FLOTSAM[kind]?.[variant % 2] ?? 0) : -1;
    const spec = drifts >= 0 ? fx.flotsam : pictureOf(kind, land, variant);
    const camp = kind === 'travellers' ? clipOf(this.#scene.textures, spec, 'camp') : null;
    const view = new View(id, kind, land, spec, camp);
    view.drifts = drifts;
    if (this.#buried.delete(id)) view.bared = 0;
    view.flag.anchor.set(siteArt.mark.at[0] / siteArt.mark.w, 1);
    this.#things.addChild(view.root);
    this.#flags.addChild(view.flag);
    this.#bars.addChild(view.bar);
    this.#views.set(id, view);
    return view;
  }

  /** Nobody is fooled any more. */
  #dissolve(mirage: Mirage, x: number, { clock, dt }: Moment): void {
    mirage.view.x = this.#scene.groundX(x);
    mirage.show(clock, tints.wayside, this.#scene.calm);
    if (!mirage.fade(dt)) return;
    mirage.view.destroy();
    this.#fading.delete(mirage);
  }

  #remove(view: View): void {
    this.#views.delete(view.id);
    if (view.mirage && view.root.visible) {
      this.#things.addChild(view.mirage.view);
      this.#fading.set(view.mirage, view.worldX);
    }
    view.root.destroy({ children: true });
    view.dug?.destroy();
    view.flag.destroy();
    view.bar.destroy({ children: true });
  }
}
