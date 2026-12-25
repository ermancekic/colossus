import { Container, Sprite, type Texture } from 'pixi.js';
import { foes } from '../../assets/manifest';
import { FoeSlot } from '../../generated/layout';
import { FOE_ACT, type FoeAct } from '../../generated/types';
import { clipOf, frameAt, indexAt, type Clip } from '../life/clips';
import { approach, between, clamp, mix } from '../life/rows';
import type { Blood } from '../red/blood';
import type { Moment, Scene } from '../scene';
import type { Bursts } from './bursts';
import type { Glow } from './glow';
import type { Shock } from './shock';
import { put } from './turned';

const TICK_MS = 100;
/** The ground trembles in pulses that come closer and grow until it bursts. */
const PULSE_MS = 340;
const GROWS_MS = 4200;
/** Pixels below the walking line, a little closer to us than the beast. */
const STANDS = 4;
/** Comes up again this close to its old hole and uses it. */
const SAME_HOLE = 30;
/** Nearer than this it is beneath the beast. */
const FEET = 300;
/** Thick middle of its body in the picture, from its foot. */
const BODY = { x: 0, y: -90 };
/** Middle of its mouth in every picture of the duel, from its foot. */
const MAWS = {
  sway: [
    [-29, -135],
    [-21, -142],
    [-20, -137],
    [-25, -133],
  ],
  rear: [
    [-9, -133],
    [-7, -161],
    [-2, -170],
  ],
  strike: [
    [-37, -150],
    [-92, -117],
    [-132, -100],
    [-82, -120],
  ],
  hurt: [
    [-10, -147],
    [-25, -113],
  ],
} as const satisfies Partial<Record<FoeAct, readonly (readonly [x: number, y: number])[]>>;
const RED = 0xff4a3c;
const FLINCH_MS = 220;
/** After a hit it glows for a moment. */
const STUNG = 0xffb0a0;

/** Acts in which it stands in its crater, drawn apart from it. The others bring their own torn earth. */
type Duel = keyof typeof MAWS;
type Upheaval = 'burst' | 'dive';

/**
 * Milliseconds at which each picture ends. It coils before it strikes, so that
 * it is stretched out in the moment of the bite, and it is heavy: it sinks
 * into the ground slowly.
 */
const STRIKES = [390, 500, 820, 1400] as const;
const SINKS = [240, 460, 720, 1150] as const;

/** What stays where it has burst out. The beast walks through between both halves. */
interface Crater {
  /** World position. */
  readonly x: number;
  readonly rear: Sprite;
  readonly front: Sprite;
}

/** The Carrion Wyrm: trembling earth, the eruption, and the duel before the beast's head. */
export class Wyrm {
  readonly #scene: Scene;
  readonly #bursts: Bursts;
  readonly #blood: Blood;
  readonly #glow: Glow;
  readonly #shock: Shock;
  readonly #rears = new Container();
  readonly #box = new Container();
  readonly #sprite: Sprite;
  readonly #duel: Readonly<Record<Duel, Clip>>;
  readonly #upheaval: Readonly<Record<Upheaval, Clip>>;
  readonly #craters: Crater[] = [];
  #act: FoeAct | null = null;
  /** World position. */
  #x = 0;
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
    const { textures, layers } = scene;
    const duel = (tag: Duel) => clipOf(textures, foes.wyrmDuel, tag);
    this.#duel = {
      sway: duel('sway'),
      rear: duel('rear'),
      strike: { ...duel('strike'), ends: STRIKES, length: STRIKES.at(-1)! },
      hurt: duel('hurt'),
    };
    this.#upheaval = {
      burst: clipOf(textures, foes.wyrm, 'burst'),
      dive: { ...clipOf(textures, foes.wyrm, 'dive'), ends: SINKS, length: SINKS.at(-1)! },
    };
    layers.behind.addChild(this.#rears);
    this.#sprite = this.#box.addChild(new Sprite({ visible: false }));
    layers.front.addChild(this.#box);
  }

  get strikes(): boolean {
    return this.#act === 'strike';
  }

  begin({ beastX }: Moment): void {
    this.#seen = false;
    for (let i = this.#craters.length - 1; i >= 0; i--) {
      const { x, rear, front } = this.#craters[i]!;
      if (x - beastX < this.#scene.left - rear.width) {
        rear.destroy();
        front.destroy();
        this.#craters.splice(i, 1);
        continue;
      }
      const { zoom } = this.#scene;
      const y = STANDS - Math.round(this.#shock.lift(x - beastX) * 0.3);
      for (const half of [rear, front]) {
        half.visible = true;
        half.position.set(this.#scene.groundX(x), Math.round(y * zoom) / zoom);
      }
    }
  }

  settle(): void {
    if (this.#seen || this.#act === null) return;
    // Its body lies in torn earth of its own.
    if (this.#act !== 'below') this.#hide(this.#craterAt(this.#x));
    this.#sprite.visible = false;
    this.#act = null;
    this.#health = NaN;
  }

  show({ frame, clock, beastX }: Moment, step: number, row: number, before: number): void {
    const { current, previous, alpha } = frame;
    const to = current[row + FoeSlot.X]!;
    this.#x = (before < 0 ? to : mix(previous[before + FoeSlot.X]!, to, alpha)) / 1000;
    const x = this.#x - beastX;
    const act = FOE_ACT[current[row + FoeSlot.Act]!]!;
    const age = (current[row + FoeSlot.Age]! + alpha) * TICK_MS;
    const first = this.#act === null;
    this.#seen = true;
    if (act !== this.#act) this.#turn(act, x, first);
    this.#act = act;

    const health = current[row + FoeSlot.Hp]!;
    const stung = health < this.#health;
    this.#health = health;
    this.#sprite.visible = true;
    this.#sprite.alpha = 1;
    if (act === 'below') {
      if (stung) this.#crush(x);
      return this.#tremble(x, age, clock, step);
    }
    this.#sting(stung, x, step);
    const upheaval = act === 'burst' || act === 'dive' ? this.#upheaval[act] : null;
    if (upheaval && age < upheaval.length) {
      this.#stand(x, frameAt(upheaval, age));
      this.#hide(this.#craterAt(this.#x));
      this.#churn(x, step);
    } else if (act === 'dive') {
      // Gone: only the hole is left.
      this.#sprite.visible = false;
    } else {
      this.#fight(act in this.#duel ? (act as Duel) : 'sway', x, age, clock, step);
    }
  }

  destroy(): void {
    this.#rears.destroy({ children: true });
    this.#box.destroy({ children: true });
  }

  /** The body moves in the pictures, its foot stays in the crater. */
  #fight(act: Duel, x: number, age: number, clock: number, step: number): void {
    this.#craterAt(this.#x) ?? this.#tear(this.#x);
    const clip = this.#duel[act];
    const index = indexAt(clip, act === 'sway' ? clock : Math.min(age, clip.length - 1));
    // Every muscle is tight: it shivers more and more.
    const tight = act === 'rear' && !this.#scene.calm;
    const shiver = tight ? Math.sin(clock * 0.11) * clamp(age / 900, 0, 1.4) : 0;
    this.#stand(x + shiver, clip.frames[index]!);
    if (act !== 'rear') return;
    const [mawX, mawY] = MAWS.rear[index]!;
    this.#threaten(x + mawX, mawY, clock, step);
  }

  #stand(x: number, texture: Texture): void {
    const { zoom } = this.#scene;
    put(this.#sprite, texture);
    const y = STANDS - Math.round(this.#shock.lift(x) * 0.3);
    this.#sprite.position.set(Math.round(x * zoom) / zoom, Math.round(y * zoom) / zoom);
  }

  // ---------------------------------------------------------- the crater

  #craterAt(x: number): Crater | undefined {
    return this.#craters.find((crater) => Math.abs(crater.x - x) < SAME_HOLE);
  }

  #tear(x: number): void {
    const { textures } = this.#scene;
    const half = (tag: 'rear' | 'front') => {
      const texture = textures.tag(foes.wyrmHole, tag)[0]!;
      const sprite = new Sprite(texture);
      sprite.position.set(this.#scene.groundX(x), STANDS);
      return sprite;
    };
    this.#craters.push({
      x,
      rear: this.#rears.addChild(half('rear')),
      front: this.#box.addChild(half('front')),
    });
  }

  #hide(crater: Crater | undefined): void {
    if (crater) crater.rear.visible = crater.front.visible = false;
  }

  #turn(act: FoeAct, x: number, first: boolean): void {
    // A loaded journey shows it as it is.
    if (first && act !== 'below') return;
    const [mawX, mawY] = MAWS.hurt[0];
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
        this.#blood.splash(x + mawX, mawY + 24, 1, 1);
        this.#blood.splash(x + mawX + 14, mawY + 46, 1, 0.7);
        this.#bursts.dust(x + mawX, mawY + 30, 50, 6);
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

  /** It cannot be seen: a mound of broken earth runs along the path where it digs. */
  #tremble(x: number, age: number, clock: number, step: number): void {
    const sprite = this.#sprite;
    put(sprite, this.#upheaval.burst.frames[0]!);
    sprite.alpha = clamp((age - 300) / 700, 0, 1);
    const heave = this.#scene.calm ? 0 : Math.round(1.5 + 1.5 * Math.sin(clock * 0.03));
    const { zoom } = this.#scene;
    sprite.position.set(Math.round(x * zoom) / zoom, STANDS + heave);
    this.#pulse -= step;
    if (this.#pulse > 0) return;
    // Beneath the feet of the beast there is no time left for a slow beginning.
    const near = clamp(age / GROWS_MS, x < FEET ? 0.5 : 0.12, 1);
    this.#pulse = PULSE_MS * between(1.1 - 0.55 * near, 1.4 - 0.6 * near);
    this.#scene.quake(x, 0.14 + 0.42 * near);
    this.#shock.strike(x, 0.12 + 0.25 * near);
    this.#bursts.rubble('earth', x + between(-9, 9), 2, 34, Math.round(3 + 8 * near), 90 + 90 * near);
    this.#bursts.dust(x + between(-12, 12), 2, 60, Math.round(2 + 4 * near));
  }

  /** Mouth wide open over the beast's head: this is the moment. `x` and `y`: the mouth. */
  #threaten(x: number, y: number, clock: number, step: number): void {
    this.#glow.shine(x, y, 74, RED, 0.55 + 0.35 * Math.sin(clock * 0.02));
    this.#spit -= step;
    if (this.#spit > 0) return;
    this.#spit = 110;
    this.#blood.drip(x + between(-20, 4), y + 24);
    this.#bursts.dust(this.#sprite.x + between(-34, 34), 2, 20, 1);
  }

  #churn(x: number, step: number): void {
    this.#pulse -= step;
    if (this.#pulse > 0) return;
    this.#pulse = 70;
    this.#bursts.rubble('earth', x, 0, 80, 5, 190);
    this.#bursts.dust(x, 2, 110, 3);
  }

  /** The hooves have come down on it, right through the earth. */
  #crush(x: number): void {
    for (const offset of [-34, -10, 14, 38]) {
      this.#blood.splash(x + offset, -14, 1, offset / 60);
      this.#blood.pool(x + offset, 5, 'large');
    }
    this.#bursts.rubble('earth', x, -10, 90, 30, 260);
  }

  #sting(stung: boolean, x: number, step: number): void {
    if (stung) {
      this.#flinch = FLINCH_MS;
      this.#blood.splash(x + BODY.x - 18, BODY.y - between(0, 60), 0.8, between(-0.4, 0.9));
    }
    this.#flinch = approach(this.#flinch, 0, step);
    this.#sprite.tint = this.#flinch > FLINCH_MS * 0.55 ? STUNG : 0xffffff;
  }
}
