import { Container, Sprite } from 'pixi.js';
import { foes } from '../../assets/manifest';
import { FoeSlot } from '../../generated/layout';
import { FOE_ACT, type FoeAct } from '../../generated/types';
import { clipOf, frameAt, type Clip } from '../life/clips';
import { approach, between, clamp, mix } from '../life/rows';
import type { Blood } from '../red/blood';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Glow } from './glow';
import { at, type Keys } from './keys';
import type { Shock } from './shock';

const TICK_MS = 100;
/** The ground trembles in pulses that come closer and grow until it bursts. */
const PULSE_MS = 340;
const GROWS_MS = 4200;
/** Mouth and thick middle of its body in the picture, from its foot. */
const MAW = { x: -46, y: -176 };
const BODY = { x: 0, y: -90 };
const RED = 0xff4a3c;
const FLINCH_MS = 220;
/** After a hit it glows for a moment. */
const STUNG = 0xffb0a0;

type Act = Extract<FoeAct, 'burst' | 'sway' | 'rear' | 'strike' | 'hurt' | 'dive'>;

/** Pixels it leans away from the beast (positive) or throws itself at it, over the milliseconds of an act. */
const LUNGE: Record<Act, Keys> = {
  burst: [[0, 0]],
  sway: [[0, 0]],
  rear: [
    [0, 0],
    [700, 15],
    [2400, 21],
  ],
  strike: [
    [0, 21],
    [120, 24],
    [330, -44],
    [520, -38],
    [1100, 0],
  ],
  hurt: [
    [0, 12],
    [110, 34],
    [500, 26],
    [1400, 0],
  ],
  dive: [[0, 0]],
};

/** The Carrion Wyrm: trembling earth, the eruption, and the duel before the beast's head. */
export class Wyrm {
  /** From the beast's centre; `null` while it is not above the ground. */
  x: number | null = null;

  readonly #scene: Scene;
  readonly #bursts: Bursts;
  readonly #blood: Blood;
  readonly #glow: Glow;
  readonly #shock: Shock;
  readonly #box = new Container();
  readonly #sprite: Sprite;
  readonly #clips: Readonly<Record<Act, Clip>>;
  #act: FoeAct | null = null;
  #health = NaN;
  #flinch = 0;
  #pulse = 0;
  #spit = 0;
  #seen = false;

  constructor(scene: Scene, parts: { bursts: Bursts; blood: Blood; glow: Glow; shock: Shock }) {
    this.#scene = scene;
    this.#bursts = parts.bursts;
    this.#blood = parts.blood;
    this.#glow = parts.glow;
    this.#shock = parts.shock;
    const clip = (tag: Act) => clipOf(scene.textures, foes.wyrm, tag);
    this.#clips = {
      burst: clip('burst'),
      sway: clip('sway'),
      rear: clip('rear'),
      strike: clip('strike'),
      hurt: clip('hurt'),
      dive: clip('dive'),
    };
    this.#sprite = this.#box.addChild(new Sprite({ visible: false }));
    this.#sprite.anchor.set(foes.wyrm.at[0] / foes.wyrm.w, 1);
    scene.layers.front.addChild(this.#box);
  }

  begin(): void {
    this.#seen = false;
  }

  settle(): void {
    if (this.#seen) return;
    this.#sprite.visible = false;
    this.#act = null;
    this.#health = NaN;
    this.x = null;
  }

  show({ frame, clock, beastX }: Moment, step: number, row: number, before: number): void {
    const { current, previous, alpha } = frame;
    const to = current[row + FoeSlot.X]!;
    const x = (before < 0 ? to : mix(previous[before + FoeSlot.X]!, to, alpha)) / 1000 - beastX;
    const act = FOE_ACT[current[row + FoeSlot.Act]!]!;
    const age = (current[row + FoeSlot.Age]! + alpha) * TICK_MS;
    const first = !this.#seen && this.#act === null;
    this.#seen = true;
    if (act !== this.#act) this.#turn(act, x, first);
    this.#act = act;

    const sprite = this.#sprite;
    sprite.visible = act !== 'below';
    this.x = sprite.visible ? x : null;
    if (act === 'below') return this.#tremble(x, age, step);

    const known = act in this.#clips ? (act as Act) : 'sway';
    const clip = this.#clips[known];
    sprite.texture = known === 'sway' ? frameAt(clip, clock) : frameAt(clip, Math.min(age, clip.length - 1));
    this.#sting(current[row + FoeSlot.Hp]!, x, step);
    let lunge = at(LUNGE[known], age, known === 'strike' && age < 340);
    if (!this.#scene.calm) {
      if (known === 'sway') lunge += 5 * Math.sin(clock * 0.0017);
      // Every muscle is tight: it shivers more and more.
      if (known === 'rear') lunge += Math.sin(clock * 0.11) * clamp(age / 900, 0, 1.4);
    }
    const { zoom } = this.#scene;
    const hop = this.#shock.lift(x) * 0.3;
    sprite.position.set(Math.round((x + lunge) * zoom) / zoom, 4 - Math.round(hop));
    if (known === 'rear') this.#threaten(x + lunge, clock, step);
    if ((known === 'burst' || known === 'dive') && age < clip.length) this.#churn(x, step);
  }

  destroy(): void {
    this.#box.destroy({ children: true });
  }

  #turn(act: FoeAct, x: number, first: boolean): void {
    // A loaded journey shows it as it is.
    if (first && act !== 'below') return;
    switch (act) {
      case 'burst':
        this.#scene.freeze(60);
        this.#quake(x, 1.9);
        this.#bursts.rubble('earth', x, 0, 96, 54, 400);
        this.#bursts.rubble('rock', x, 0, 70, 18, 320);
        this.#bursts.ring(x, 1);
        this.#bursts.plume(x, 120, 34, 420);
        break;
      case 'hurt':
        this.#scene.freeze(90);
        this.#quake(x, 1.3);
        this.#blood.splash(x + MAW.x, MAW.y + 24, 1, 1);
        this.#blood.splash(x + MAW.x + 14, MAW.y + 46, 1, 0.7);
        this.#bursts.dust(x + MAW.x, MAW.y + 30, 50, 6);
        break;
      case 'dive':
        this.#quake(x, 0.8);
        break;
    }
  }

  #quake(x: number, strength: number): void {
    this.#scene.quake(x, strength);
    this.#shock.strike(x, Math.min(1, strength * 0.6));
  }

  /** It cannot be seen yet: the path heaves where it digs. */
  #tremble(x: number, age: number, step: number): void {
    this.#pulse -= step;
    if (this.#pulse > 0) return;
    const near = clamp(age / GROWS_MS, 0.12, 1);
    this.#pulse = PULSE_MS * between(1.1 - 0.55 * near, 1.4 - 0.6 * near);
    this.#scene.quake(x, 0.14 + 0.42 * near);
    this.#shock.strike(x, 0.12 + 0.25 * near);
    this.#bursts.rubble('earth', x + between(-9, 9), 2, 34, Math.round(3 + 8 * near), 90 + 90 * near);
    this.#bursts.dust(x + between(-12, 12), 2, 60, Math.round(2 + 4 * near));
  }

  /** Mouth wide open over the beast's head: this is the moment. */
  #threaten(x: number, clock: number, step: number): void {
    this.#glow.shine(x + MAW.x + 20, MAW.y, 74, RED, 0.55 + 0.35 * Math.sin(clock * 0.02));
    this.#spit -= step;
    if (this.#spit > 0) return;
    this.#spit = 110;
    this.#blood.drip(x + MAW.x + between(0, 24), MAW.y + 16);
    this.#bursts.dust(x + between(-34, 34), 2, 20, 1);
  }

  #churn(x: number, step: number): void {
    this.#pulse -= step;
    if (this.#pulse > 0) return;
    this.#pulse = 70;
    this.#bursts.rubble('earth', x, 0, 80, 5, 190);
    this.#bursts.dust(x, 2, 110, 3);
  }

  #sting(health: number, x: number, step: number): void {
    if (health < this.#health) {
      this.#flinch = FLINCH_MS;
      this.#blood.splash(x + BODY.x - 18, BODY.y - between(0, 60), 0.8, between(-0.4, 0.9));
    }
    this.#health = health;
    this.#flinch = approach(this.#flinch, 0, step);
    this.#sprite.tint = this.#flinch > FLINCH_MS * 0.55 ? STUNG : 0xffffff;
  }
}
