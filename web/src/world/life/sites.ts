import { Container, Sprite, Texture } from 'pixi.js';
import { sites as siteArt, type SpriteSpec } from '../../assets/manifest';
import { Head, SITESLOT_STRIDE, SiteSlot } from '../../generated/layout';
import { BIOME, SITE_KIND, type SiteKind } from '../../generated/types';
import type { Moment, Scene } from '../scene';
import { clipOf, frameAt, type Clip } from './clips';
import { CRUMB_OF_SITE, type Effects } from './effects';
import type { People } from './people';
import { approach, clamp, scatter } from './rows';

const MARKED = 1;
const BUSY = 4;

const BAR_WIDTH = 26;
/** Bars of trees hang in front of them, higher up they would cross the beast's face. */
const TALLEST_BAR = 42;
const INK = 0x231a2b;
const BAR_COLOR: Record<SiteKind, number> = {
  grove: 0xe6cf93,
  berries: 0xe8785a,
  rock: 0xaebabb,
  herbs: 0x76c1ae,
  travellers: 0xf7b733,
};

/** Travellers notice the beast from this far away. */
const GREETING = 330;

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

interface Traveller {
  readonly body: Sprite;
  readonly clips: ReturnType<People['clips']>;
  readonly x: number;
}

class View implements Site {
  readonly root = new Container();
  readonly body = new Sprite();
  readonly flag = new Sprite();
  readonly bar = new Container();
  readonly barFill = new Sprite(Texture.WHITE);
  readonly travellers: Traveller[] = [];
  x = 0;
  marked = false;
  amount = 0;
  /** Part of the flag that is raised. */
  raised = 0;
  stage = -1;
  seen = 0;

  constructor(
    readonly id: number,
    readonly kind: SiteKind,
    readonly spec: SpriteSpec,
  ) {
    this.body.anchor.set(0.5, 1);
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

function specOf(kind: SiteKind, biome: number, variant: number): SpriteSpec {
  if (kind === 'travellers') return siteArt.travellers;
  const look = variant % 2;
  if (kind === 'grove') return siteArt[`grove-${BIOME[biome] ?? 'meadow'}-${look}` as keyof typeof siteArt];
  return siteArt[`${kind}-${look}` as keyof typeof siteArt];
}

export class Sites {
  /** Site whose bar is shown even when nobody works there. */
  pointed = 0;

  readonly #scene: Scene;
  readonly #effects: Effects;
  readonly #people: People;
  readonly #views = new Map<number, View>();
  readonly #things = new Container();
  readonly #flags = new Container();
  readonly #bars = new Container();
  readonly #flag: Clip;
  readonly #camp: Clip;
  readonly #sign: Sprite;
  readonly #arch: Sprite;
  #pass = 0;

  constructor(scene: Scene, effects: Effects, people: People) {
    this.#scene = scene;
    this.#effects = effects;
    this.#people = people;
    this.#flag = clipOf(scene.textures, siteArt.mark, 'wave');
    this.#camp = clipOf(scene.textures, siteArt.travellers, 'camp');
    this.#arch = this.#things.addChild(new Sprite(scene.textures.one(siteArt.arch)));
    this.#sign = this.#things.addChild(new Sprite(scene.textures.one(siteArt.signpost)));
    scene.layers.behind.addChild(this.#things);
    scene.layers.front.addChildAt(this.#flags, 0);
    scene.layers.front.addChild(this.#bars);
  }

  update(moment: Moment): void {
    const { current } = moment.frame;
    const at = current[Head.SitesAt]!;
    const count = current[Head.SitesLen]!;
    this.#pass++;
    for (let i = 0; i < count; i++) this.#show(moment, at + i * SITESLOT_STRIDE);
    if (this.#views.size > count) {
      for (const view of this.#views.values()) if (view.seen !== this.#pass) this.#remove(view);
    }
    this.#stand(this.#sign, current[Head.LegEnd]! / 1000, moment.beastX);
    this.#stand(this.#arch, current[Head.GoalX]! / 1000, moment.beastX);
  }

  get(id: number): Site | undefined {
    return this.#views.get(id);
  }

  at(x: number, y: number): Site | null {
    if (y > 8) return null;
    for (const view of this.#views.values()) {
      // Low bushes are hard to hit, so leave some room above them.
      if (Math.abs(x - view.x) <= view.width / 2 + 3 && y > -Math.max(view.height, 34)) return view;
    }
    return null;
  }

  /** The camp the beast is just passing. */
  camp(): Site | null {
    for (const view of this.#views.values()) {
      if (view.kind === 'travellers' && Math.abs(view.x) < GREETING) return view;
    }
    return null;
  }

  /** Somebody at `x` struck: lets crumbs fly out of the nearest site. */
  strike(x: number, y: number, direction: number): void {
    let nearest: View | null = null;
    for (const view of this.#views.values()) {
      if (Math.abs(view.x - x) < view.width && (!nearest || Math.abs(view.x - x) < Math.abs(nearest.x - x))) {
        nearest = view;
      }
    }
    if (!nearest) return;
    this.#effects.crumbs(CRUMB_OF_SITE[nearest.kind], x + direction * 7, y - 6, direction, 3);
    if (nearest.kind === 'grove' && Math.random() < 0.5) {
      this.#effects.leaves(nearest.x, -nearest.height * 0.55, nearest.width * 0.7, 14, 1);
    }
  }

  destroy(): void {
    for (const box of [this.#things, this.#flags, this.#bars]) box.destroy({ children: true });
  }

  #stand(sprite: Sprite, worldX: number, beastX: number): void {
    const x = worldX - beastX;
    sprite.visible = x > this.#scene.left - sprite.width && x < this.#scene.right + sprite.width;
    if (sprite.visible) sprite.x = this.#scene.groundX(worldX);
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
    view.marked = (flags & MARKED) !== 0;
    view.amount = current[row + SiteSlot.Amount]!;
    const onScreen = view.x > this.#scene.left - view.width && view.x < this.#scene.right + view.width;
    view.root.visible = onScreen;
    view.raised = approach(view.raised, view.marked ? 1 : 0, moment.realDt / 180);
    view.flag.visible = onScreen && view.raised > 0;
    const pointed = this.pointed === id;
    view.bar.visible = onScreen && view.amount > 0 && ((flags & BUSY) !== 0 || pointed);
    if (!onScreen) return;

    const x = this.#scene.groundX(worldX);
    view.root.x = x;
    this.#deplete(view, current[row + SiteSlot.Max]!);
    if (view.kind === 'travellers') this.#greet(view, moment);
    if (view.flag.visible) {
      view.flag.texture = frameAt(this.#flag, moment.clock + id * 90);
      view.flag.position.set(x - Math.round(view.width * 0.3), 3 + Math.round((1 - view.raised) * 12));
      view.flag.alpha = view.raised;
    }
    if (view.bar.visible) {
      const part = clamp(view.amount / Math.max(1, current[row + SiteSlot.Max]!), 0, 1);
      view.barFill.setSize(Math.max(1, Math.round(part * BAR_WIDTH)), 3);
      view.bar.position.set(x - Math.round(BAR_WIDTH / 2) - 1, -Math.min(view.height, TALLEST_BAR) - 9);
    }
  }

  /** Shows by the picture how much is left, with a small burst when it changes. */
  #deplete(view: View, max: number): void {
    if (view.kind === 'travellers') return;
    const stage = view.amount <= 0 ? 2 : view.amount * 2 <= max ? 1 : 0;
    if (stage === view.stage) return;
    if (view.stage >= 0) {
      this.#effects.dust(view.x, 2, view.width, 8);
      if (view.kind === 'grove') this.#effects.leaves(view.x, -view.height * 0.4, view.width, 30, 12);
      this.#effects.crumbs(CRUMB_OF_SITE[view.kind], view.x, -10, 0, 12);
    }
    view.stage = stage;
    view.body.texture = this.#scene.textures.tag(view.spec, (['full', 'half', 'empty'] as const)[stage]!)[0]!;
  }

  /** People sit around the fire and jump up when the beast comes. */
  #greet(view: View, moment: Moment): void {
    view.body.texture =
      view.amount > 0 ? frameAt(this.#camp, moment.clock) : this.#scene.textures.tag(view.spec, 'gone')[0]!;
    const near = Math.abs(view.x) < GREETING;
    for (let i = 0; i < view.travellers.length; i++) {
      const { body, clips, x } = view.travellers[i]!;
      body.visible = i < view.amount;
      const time = moment.clock + i * 517 + view.id * 91;
      body.texture = frameAt(near ? clips.cheer : clips.sit, time);
      body.y = near ? -Math.max(0, Math.round(Math.sin(time * 0.011) * 3)) : 0;
      body.scale.x = near ? (view.x > 0 ? -1 : 1) : x > 0 ? -1 : 1;
    }
  }

  #add(id: number, buffer: Int32Array, row: number): View {
    const kind = SITE_KIND[buffer[row + SiteSlot.Kind]!]!;
    const spec = specOf(kind, buffer[row + SiteSlot.Biome]!, buffer[row + SiteSlot.Variant]!);
    const view = new View(id, kind, spec);
    view.flag.anchor.set(siteArt.mark.at[0] / siteArt.mark.w, 1);
    this.#things.addChild(view.root);
    this.#flags.addChild(view.flag);
    this.#bars.addChild(view.bar);
    if (kind === 'travellers') {
      const count = buffer[row + SiteSlot.Amount]!;
      for (let i = 0; i < count; i++) {
        const body = view.root.addChild(new Sprite());
        body.anchor.set(0.5, 1);
        const x = [-13, 13, -25][i % 3]! + Math.round(scatter(id, i) * 4);
        body.x = x;
        view.travellers.push({ body, x, clips: this.#people.clips(0, Math.floor(scatter(id, i + 9) * 3)) });
      }
    }
    this.#views.set(id, view);
    return view;
  }

  #remove(view: View): void {
    this.#views.delete(view.id);
    view.root.destroy({ children: true });
    view.flag.destroy();
    view.bar.destroy({ children: true });
  }
}
