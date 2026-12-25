import { Container, Sprite } from 'pixi.js';
import { foes as art } from '../../assets/manifest';
import { SHOTSLOT_STRIDE, ShotSlot } from '../../generated/layout';
import { SHOT_KIND, type ShotKind } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { mix } from '../life/rows';
import type { Town } from '../life/town';
import type { Blood } from '../red/blood';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Chain, Chains } from './chains';
import type { Foes } from './foes';
import type { Glow } from './glow';
import type { Hooks } from './hooks';
import type { Sharp, StuckShots } from './stuck';
import { put, Turned } from './turned';
import { Views } from './views';

const TICKS_PER_SECOND = 10;
/** Pull on shots that fly past their mark, in units per second squared. */
const GRAVITY = 90;
/** Nothing may stick in the air: a miss goes on until it meets something, at most this long. */
const ASTRAY_MS = 2500;
/** Somebody this close to where a shot comes down is the one it hit. */
const HIT_ROOM = 13;
const TORCH_LIGHT = 0xffa040;
/** From the middle of a foe on the ground to the hand that throws. */
const HAND = 13;

interface Shot {
  readonly sprite: Sprite;
  readonly kind: ShotKind;
  from: number;
  /** What a harpoon drags behind it. */
  chain: Chain | null;
  /** World position and height, y down. */
  x: number;
  y: number;
  /** Units per second. */
  vx: number;
  vy: number;
  spark: number;
  age: number;
  seen: number;
}

const isSharp = (kind: ShotKind): kind is Sharp => kind === 'arrow' || kind === 'bolt';

/** Everything that is shot or thrown, from the string to where it comes down. */
export class Shots {
  readonly #scene: Scene;
  readonly #town: Town;
  readonly #bursts: Bursts;
  readonly #blood: Blood;
  readonly #glow: Glow;
  readonly #stuck: StuckShots;
  readonly #hooks: Hooks;
  readonly #chains: Chains;
  readonly #foes: Foes;
  readonly #box = new Container();
  readonly #turned: Readonly<Record<Sharp, Turned>>;
  readonly #spinning: Readonly<Record<'boulder' | 'torch', Clip>>;
  readonly #views: Views<Shot>;
  /** Shots that have missed and fly on. */
  readonly #astray: Shot[] = [];
  #beastX = 0;

  constructor(
    scene: Scene,
    town: Town,
    parts: { bursts: Bursts; blood: Blood; glow: Glow; stuck: StuckShots; hooks: Hooks; chains: Chains; foes: Foes },
  ) {
    this.#scene = scene;
    this.#town = town;
    this.#bursts = parts.bursts;
    this.#blood = parts.blood;
    this.#glow = parts.glow;
    this.#stuck = parts.stuck;
    this.#hooks = parts.hooks;
    this.#chains = parts.chains;
    this.#foes = parts.foes;
    const { textures } = scene;
    this.#turned = { arrow: new Turned(textures.one(art.arrow)), bolt: new Turned(textures.one(art.bolt)) };
    this.#spinning = {
      boulder: clipOf(textures, art.boulder, 'turn'),
      torch: clipOf(textures, art.torch, 'turn'),
    };
    scene.layers.air.addChild(this.#box);
    this.#views = new Views(
      { at: 'ShotsAt', count: 'ShotsLen', stride: SHOTSLOT_STRIDE },
      (buffer, row) => this.#make(SHOT_KIND[buffer[row + ShotSlot.Kind]!]!),
      (shot) => this.#comesDown(shot),
    );
  }

  /** Called for every new shot with who has loosed it. */
  onLoose: (kind: ShotKind, from: number) => void = () => {};

  update(moment: Moment, step: number): void {
    const { current, previous, alpha } = moment.frame;
    this.#beastX = moment.beastX;
    this.#views.update(moment.frame, (shot, row, before) => {
      const x = current[row + ShotSlot.X]! / 1000;
      const h = current[row + ShotSlot.H]! / 1000;
      shot.vx = (current[row + ShotSlot.Vx]! / 1000) * TICKS_PER_SECOND;
      shot.vy = (-current[row + ShotSlot.Vh]! / 1000) * TICKS_PER_SECOND;
      if (!shot.age) {
        shot.from = current[row + ShotSlot.From]!;
        this.onLoose(shot.kind, shot.from);
      }
      // A new one has been on its way for no longer than this tick.
      const fromX = before < 0 ? x - shot.vx / TICKS_PER_SECOND : previous[before + ShotSlot.X]! / 1000;
      const fromH = before < 0 ? h + shot.vy / TICKS_PER_SECOND : previous[before + ShotSlot.H]! / 1000;
      shot.x = mix(fromX, x, alpha);
      shot.y = -mix(fromH, h, alpha);
      this.#fly(shot, moment, step);
    });
    for (let i = this.#astray.length - 1; i >= 0; i--) {
      const shot = this.#astray[i]!;
      const seconds = step / 1000;
      shot.vy += GRAVITY * seconds;
      shot.x += shot.vx * seconds;
      shot.y += shot.vy * seconds;
      this.#fly(shot, moment, step);
      if (!this.#meets(shot) && shot.age < ASTRAY_MS) continue;
      this.#astray.splice(i, 1);
      this.#end(shot);
    }
  }

  destroy(): void {
    this.#box.destroy({ children: true });
    for (const turned of Object.values(this.#turned)) turned.destroy();
  }

  #fly(shot: Shot, { clock }: Moment, step: number): void {
    const { sprite, kind } = shot;
    shot.age += Math.max(1, step);
    const x = shot.x - this.#beastX;
    if (kind === 'hook') {
      const thrower = this.#foes.get(shot.from);
      if (thrower) this.#hooks.fly(shot.from, thrower.x, -HAND, shot.y, clock);
      return;
    }
    if (kind === 'harpoon') {
      shot.chain ??= this.#chains.reelOut(shot.from);
      this.#chains.trail(shot.chain, shot.x, shot.y, clock);
      return;
    }
    const { zoom } = this.#scene;
    sprite.visible = true;
    put(
      sprite,
      isSharp(kind)
        ? this.#turned[kind].at(Math.atan2(shot.vy, shot.vx))
        : frameAt(this.#spinning[kind], clock),
    );
    sprite.position.set(this.#scene.groundX(shot.x), Math.round(shot.y * zoom) / zoom);
    if (kind !== 'torch') return;
    this.#glow.shine(x, shot.y, 34, TORCH_LIGHT, 0.8);
    shot.spark -= step;
    if (shot.spark > 0) return;
    shot.spark = 26;
    this.#bursts.embers(x, shot.y, 5, 1);
  }

  /** The simulation has decided that this is the end of its way. */
  #comesDown(shot: Shot): void {
    if (shot.kind === 'hook') return void shot.sprite.destroy();
    // Its last tick was not shown.
    shot.x += shot.vx / TICKS_PER_SECOND / 2;
    shot.y += shot.vy / TICKS_PER_SECOND / 2;
    if (!isSharp(shot.kind)) return this.#end(shot);
    const x = shot.x - this.#beastX;
    const foe = this.#foes.near(x, shot.y, shot.kind === 'bolt' ? 30 : HIT_ROOM);
    if (foe) {
      this.#blood.splash(x, shot.y, shot.kind === 'bolt' ? 0.8 : 0.25, Math.sign(shot.vx));
      shot.sprite.destroy();
    } else if (this.#meets(shot)) this.#end(shot);
    else {
      shot.age = 1;
      this.#astray.push(shot);
    }
  }

  /** Whether it has reached a roof, the fur or the path. */
  #meets({ x: worldX, y }: Shot): boolean {
    if (y > 1) return true;
    const x = worldX - this.#beastX;
    if (Math.abs(x) > 165 || y > -40) return false;
    return y > this.#scene.back.surface(x) + 4 || this.#town.at(x, y - 3) !== null;
  }

  #end({ sprite, kind, chain, x: worldX, y, vx, vy }: Shot): void {
    sprite.destroy();
    chain?.box.destroy({ children: true });
    const x = worldX - this.#beastX;
    switch (kind) {
      case 'boulder':
        this.#bursts.rubble('rock', x, y, 18, 16, 170);
        this.#bursts.dust(x, y, 40, 10);
        break;
      case 'torch':
        this.#bursts.sparks(x, y, 14, 90);
        break;
      case 'harpoon':
        this.#blood.splash(x, y, 0.7, -Math.sign(vx));
        break;
      case 'arrow':
      case 'bolt':
        this.#stuck.hit(kind, x, y, Math.atan2(vy, vx));
        if (y > -6) this.#bursts.rubble('earth', x, 2, 4, kind === 'bolt' ? 9 : 3, 70);
        break;
    }
  }

  #make(kind: ShotKind): Shot {
    const sprite = this.#box.addChild(new Sprite({ visible: false }));
    return { sprite, kind, from: 0, chain: null, x: 0, y: 0, vx: 0, vy: 0, spark: 0, age: 0, seen: 0 };
  }
}
